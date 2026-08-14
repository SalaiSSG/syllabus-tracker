import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function testRejectionLifecycle() {
  console.log("🧪 Starting Automated Teacher Rejection & Resubmission Lifecycle Test...")

  // Fetch demo teacher, coordinator, and test topic
  const teacher = await prisma.user.findUniqueOrThrow({ where: { email: "teacher@y3demo.local" } })
  const coordinator = await prisma.user.findUniqueOrThrow({ where: { email: "coordinator@y3demo.local" } })
  const topic = await prisma.topic.findFirstOrThrow({ orderBy: { order: "asc" } })

  console.log(`Test Topic: ${topic.title} (${topic.id})`)

  // Clean up existing completion requests for this test topic
  await prisma.completionRequest.deleteMany({
    where: { topicId: topic.id },
  })

  // =========================================================================
  // TEST A: Teacher Submits → Coordinator Approves → Topic Status = APPROVED
  // =========================================================================
  console.log("\n--- TEST A: Submit & Approve ---")
  const reqA = await prisma.completionRequest.create({
    data: {
      topicId: topic.id,
      teacherId: teacher.id,
      status: "PENDING",
      notes: "Test A initial submission.",
    },
  })

  await prisma.$transaction(async (tx) => {
    await tx.completionRequest.update({
      where: { id: reqA.id },
      data: { status: "APPROVED" },
    })

    await tx.completionApproval.create({
      data: {
        requestId: reqA.id,
        coordinatorId: coordinator.id,
        status: "APPROVED",
        remarks: "Approved Test A",
      },
    })
  })

  let latestReq = await prisma.completionRequest.findFirst({
    where: { topicId: topic.id },
    orderBy: { requestedAt: "desc" },
  })

  console.log("TEST A Result (Status == APPROVED):", latestReq?.status === "APPROVED" ? "✅ PASS" : "❌ FAIL")
  if (latestReq?.status !== "APPROVED") throw new Error("Test A failed!")

  // =========================================================================
  // TEST B: Teacher Submits → Coordinator Rejects with Reason → Topic Status = REJECTED
  // =========================================================================
  console.log("\n--- TEST B: Submit & Reject with Feedback ---")
  const rejectionReasonText = "Evaluation marks for 3 students are missing."

  // Clean up
  await prisma.completionRequest.deleteMany({ where: { topicId: topic.id } })

  const reqB = await prisma.completionRequest.create({
    data: {
      topicId: topic.id,
      teacherId: teacher.id,
      status: "PENDING",
      notes: "Test B submission.",
    },
  })

  await prisma.$transaction(async (tx) => {
    await tx.completionRequest.update({
      where: { id: reqB.id },
      data: {
        status: "REJECTED",
        rejectionReason: rejectionReasonText,
      },
    })

    await tx.completionApproval.create({
      data: {
        requestId: reqB.id,
        coordinatorId: coordinator.id,
        status: "REJECTED",
        remarks: rejectionReasonText,
      },
    })

    await tx.auditLog.create({
      data: {
        action: "TOPIC_COMPLETION_REJECTED",
        entity: "CompletionRequest",
        entityId: reqB.id,
        performedById: coordinator.id,
        schoolId: coordinator.schoolId || null,
        details: `Rejected: ${rejectionReasonText}`,
      },
    })
  })

  latestReq = await prisma.completionRequest.findFirst({
    where: { topicId: topic.id },
    orderBy: { requestedAt: "desc" },
    include: { completionApprovals: true },
  })

  console.log("TEST B Result (Status == REJECTED):", latestReq?.status === "REJECTED" ? "✅ PASS" : "❌ FAIL")
  console.log("TEST B Feedback Stored:", latestReq?.rejectionReason === rejectionReasonText ? "✅ PASS" : "❌ FAIL")

  if (latestReq?.status !== "REJECTED" || latestReq?.rejectionReason !== rejectionReasonText) {
    throw new Error("Test B failed!")
  }

  // =========================================================================
  // TEST C: Teacher Corrects & Resubmits → Topic Status = PENDING_APPROVAL
  // =========================================================================
  console.log("\n--- TEST C: Teacher Resubmits Topic ---")
  const reqC = await prisma.completionRequest.create({
    data: {
      topicId: topic.id,
      teacherId: teacher.id,
      status: "PENDING",
      notes: "Corrected topic learning elements based on coordinator feedback.",
    },
  })

  latestReq = await prisma.completionRequest.findFirst({
    where: { topicId: topic.id },
    orderBy: { requestedAt: "desc" },
  })

  const historyCount = await prisma.completionRequest.count({
    where: { topicId: topic.id },
  })

  console.log("TEST C Resubmission Status (Status == PENDING):", latestReq?.status === "PENDING" ? "✅ PASS" : "❌ FAIL")
  console.log("TEST C Historical Rejection Preserved (Count == 2):", historyCount === 2 ? "✅ PASS" : "❌ FAIL")

  if (latestReq?.status !== "PENDING" || historyCount !== 2) {
    throw new Error("Test C failed!")
  }

  // =========================================================================
  // TEST D: Coordinator Approves Resubmission → Topic Status = APPROVED
  // =========================================================================
  console.log("\n--- TEST D: Coordinator Approves Resubmitted Request ---")
  await prisma.$transaction(async (tx) => {
    await tx.completionRequest.update({
      where: { id: reqC.id },
      data: { status: "APPROVED" },
    })

    await tx.completionApproval.create({
      data: {
        requestId: reqC.id,
        coordinatorId: coordinator.id,
        status: "APPROVED",
        remarks: "Resubmission approved successfully.",
      },
    })
  })

  latestReq = await prisma.completionRequest.findFirst({
    where: { topicId: topic.id },
    orderBy: { requestedAt: "desc" },
  })

  console.log("TEST D Resubmitted Status (Status == APPROVED):", latestReq?.status === "APPROVED" ? "✅ PASS" : "❌ FAIL")
  if (latestReq?.status !== "APPROVED") throw new Error("Test D failed!")

  console.log("\n🎉 ALL REJECTION LIFECYCLE TESTS (TESTS A, B, C, D) PASSED SUCCESSFULLY!")
  await prisma.$disconnect()
}

testRejectionLifecycle().catch((e) => {
  console.error("Test failed:", e)
  process.exit(1)
})
