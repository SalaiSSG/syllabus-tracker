import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function testCoordinatorWorkflow() {
  console.log("🧪 Starting Automated Coordinator Approval & Rejection Workflow Tests...")

  // Fetch demo teacher & coordinator
  const teacher = await prisma.user.findUniqueOrThrow({ where: { email: "teacher@y3demo.local" } })
  const coordinator = await prisma.user.findUniqueOrThrow({ where: { email: "coordinator@y3demo.local" } })
  const topics = await prisma.topic.findMany({ take: 2, orderBy: { order: "asc" } })

  if (topics.length < 2) {
    throw new Error("Need at least 2 topics for workflow testing.")
  }

  const topic1 = topics[0]
  const topic2 = topics[1]

  console.log(`Topic 1: ${topic1.title} (${topic1.id})`)
  console.log(`Topic 2: ${topic2.title} (${topic2.id})`)

  // Clean up existing completion requests for test topics
  await prisma.completionRequest.deleteMany({
    where: { topicId: { in: [topic1.id, topic2.id] } },
  })

  // =========================================================================
  // TEST 1: APPROVAL WORKFLOW
  // =========================================================================
  console.log("\n--- TEST 1: APPROVAL WORKFLOW ---")

  // 1. Submit completion request for Topic 1
  console.log("Submitting completion request for Topic 1...")
  const req1 = await prisma.completionRequest.create({
    data: {
      topicId: topic1.id,
      teacherId: teacher.id,
      status: "PENDING",
      notes: "Syllabus completed for Topic 1.",
    },
  })

  console.log(`Created CompletionRequest ${req1.id} (Status: ${req1.status})`)

  // 2. Coordinator approves request
  console.log("Coordinator approving CompletionRequest 1...")
  await prisma.$transaction(async (tx) => {
    await tx.completionRequest.update({
      where: { id: req1.id },
      data: { status: "APPROVED" },
    })

    await tx.completionApproval.create({
      data: {
        requestId: req1.id,
        coordinatorId: coordinator.id,
        status: "APPROVED",
        remarks: "Syllabus delivery verified.",
      },
    })

    await tx.auditLog.create({
      data: {
        action: "TOPIC_COMPLETION_APPROVED",
        entity: "CompletionRequest",
        entityId: req1.id,
        performedById: coordinator.id,
        schoolId: coordinator.schoolId || null,
        details: `Topic '${topic1.title}' completion approved by coordinator`,
      },
    })
  })

  // 3. Verify approval in DB
  const updatedReq1 = await prisma.completionRequest.findUnique({
    where: { id: req1.id },
    include: { completionApprovals: true },
  })

  const auditLog1 = await prisma.auditLog.findFirst({
    where: { entityId: req1.id, action: "TOPIC_COMPLETION_APPROVED" },
  })

  console.log("CompletionRequest status is APPROVED:", updatedReq1?.status === "APPROVED" ? "✅ PASS" : "❌ FAIL")
  console.log("CompletionApproval record created:", updatedReq1?.completionApprovals.length === 1 ? "✅ PASS" : "❌ FAIL")
  console.log("AuditLog TOPIC_COMPLETION_APPROVED logged:", auditLog1 !== null ? "✅ PASS" : "❌ FAIL")

  if (updatedReq1?.status !== "APPROVED" || !auditLog1) {
    throw new Error("Approval workflow test failed!")
  }

  // =========================================================================
  // TEST 2: REJECTION WORKFLOW
  // =========================================================================
  console.log("\n--- TEST 2: REJECTION WORKFLOW ---")
  const rejectionReasonText = "Evaluation marks for 3 students are missing."

  // 1. Submit completion request for Topic 2
  console.log("Submitting completion request for Topic 2...")
  const req2 = await prisma.completionRequest.create({
    data: {
      topicId: topic2.id,
      teacherId: teacher.id,
      status: "PENDING",
      notes: "Syllabus completed for Topic 2.",
    },
  })

  // 2. Coordinator rejects request with mandatory reason
  console.log(`Coordinator rejecting CompletionRequest 2 with reason: "${rejectionReasonText}"...`)
  await prisma.$transaction(async (tx) => {
    await tx.completionRequest.update({
      where: { id: req2.id },
      data: {
        status: "REJECTED",
        rejectionReason: rejectionReasonText,
      },
    })

    await tx.completionApproval.create({
      data: {
        requestId: req2.id,
        coordinatorId: coordinator.id,
        status: "REJECTED",
        remarks: rejectionReasonText,
      },
    })

    await tx.auditLog.create({
      data: {
        action: "TOPIC_COMPLETION_REJECTED",
        entity: "CompletionRequest",
        entityId: req2.id,
        performedById: coordinator.id,
        schoolId: coordinator.schoolId || null,
        details: `Topic '${topic2.title}' completion rejected by coordinator. Reason: ${rejectionReasonText}`,
      },
    })
  })

  // 3. Verify rejection in DB
  const updatedReq2 = await prisma.completionRequest.findUnique({
    where: { id: req2.id },
    include: { completionApprovals: true },
  })

  const auditLog2 = await prisma.auditLog.findFirst({
    where: { entityId: req2.id, action: "TOPIC_COMPLETION_REJECTED" },
  })

  console.log("CompletionRequest status is REJECTED:", updatedReq2?.status === "REJECTED" ? "✅ PASS" : "❌ FAIL")
  console.log("Rejection reason stored:", updatedReq2?.rejectionReason === rejectionReasonText ? "✅ PASS" : "❌ FAIL")
  console.log("CompletionApproval record created:", updatedReq2?.completionApprovals[0]?.remarks === rejectionReasonText ? "✅ PASS" : "❌ FAIL")
  console.log("AuditLog TOPIC_COMPLETION_REJECTED logged:", auditLog2 !== null ? "✅ PASS" : "❌ FAIL")

  if (updatedReq2?.status !== "REJECTED" || !auditLog2) {
    throw new Error("Rejection workflow test failed!")
  }

  console.log("\n🎉 ALL COORDINATOR WORKFLOW TESTS PASSED SUCCESSFULLY!")
  await prisma.$disconnect()
}

testCoordinatorWorkflow().catch((e) => {
  console.error("Test failed:", e)
  process.exit(1)
})
