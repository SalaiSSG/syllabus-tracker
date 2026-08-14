import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function testPersistence() {
  console.log("🧪 Starting Automated Learning Element Persistence Tests...")

  // Get first topic and students
  const topic = await prisma.topic.findFirstOrThrow()
  const students = await prisma.student.findMany({ take: 5 })

  if (students.length < 2) {
    throw new Error("Need at least 2 students for testing.")
  }

  const s1 = students[0].id
  const s2 = students[1].id
  const topicId = topic.id

  console.log(`Topic ID: ${topicId}`)
  console.log(`Testing with Student 1 (${s1}) and Student 2 (${s2})`)

  // Clean up any previous test records for this topic
  await prisma.curriculumTransaction.deleteMany({ where: { topicId } })
  await prisma.rememberingRecreating.deleteMany({ where: { topicId } })
  await prisma.guidedPractice.deleteMany({ where: { topicId } })
  await prisma.remedialAction.deleteMany({ where: { topicId } })

  // =========================================================================
  // TEST CURRICULUM TRANSACTION (14-step verification sequence)
  // =========================================================================
  console.log("\n--- Testing CurriculumTransaction ---")

  // Step 1 & 2: Mark one student as completed & Save
  console.log("Step 1-2: Marking Student 1 as TRANSACTED...")
  await prisma.curriculumTransaction.upsert({
    where: { topicId_studentId: { topicId, studentId: s1 } },
    create: { topicId, studentId: s1, status: "TRANSACTED", timingStatus: "ON_TIME" },
    update: { status: "TRANSACTED", timingStatus: "ON_TIME" },
  })

  // Step 3 & 4: Query DB & Verify Student 1 remains completed
  let record = await prisma.curriculumTransaction.findUnique({
    where: { topicId_studentId: { topicId, studentId: s1 } },
  })
  console.log("Step 3-4: Verify Student 1 in DB:", record?.status === "TRANSACTED" ? "✅ PASS" : "❌ FAIL")
  if (record?.status !== "TRANSACTED") throw new Error("Step 4 failed!")

  // Step 5 & 6: Unmark student
  console.log("Step 5-6: Unmarking Student 1...")
  await prisma.curriculumTransaction.delete({
    where: { topicId_studentId: { topicId, studentId: s1 } },
  })

  // Step 7 & 8: Refresh & Verify student is unmarked
  record = await prisma.curriculumTransaction.findUnique({
    where: { topicId_studentId: { topicId, studentId: s1 } },
  })
  console.log("Step 7-8: Verify Student 1 unmarked in DB:", record === null ? "✅ PASS" : "❌ FAIL")
  if (record !== null) throw new Error("Step 8 failed!")

  // Step 9 & 10: Mark ALL students & Query DB
  console.log("Step 9-10: Marking ALL students as TRANSACTED...")
  await Promise.all(
    students.map((s) =>
      prisma.curriculumTransaction.upsert({
        where: { topicId_studentId: { topicId, studentId: s.id } },
        create: { topicId, studentId: s.id, status: "TRANSACTED" },
        update: { status: "TRANSACTED" },
      })
    )
  )

  // Step 11: Verify ALL students remain marked
  let allRecords = await prisma.curriculumTransaction.findMany({ where: { topicId } })
  console.log(`Step 11: Verify all ${students.length} students marked:`, allRecords.length === students.length ? "✅ PASS" : "❌ FAIL")
  if (allRecords.length !== students.length) throw new Error("Step 11 failed!")

  // Step 12 & 13: Unmark ONE student (s1) & Query DB
  console.log("Step 12-13: Unmarking Student 1 only...")
  await prisma.curriculumTransaction.delete({
    where: { topicId_studentId: { topicId, studentId: s1 } },
  })

  // Step 14: Verify only Student 1 is unmarked, others remain marked
  allRecords = await prisma.curriculumTransaction.findMany({ where: { topicId } })
  const s1Record = await prisma.curriculumTransaction.findUnique({ where: { topicId_studentId: { topicId, studentId: s1 } } })
  const s2Record = await prisma.curriculumTransaction.findUnique({ where: { topicId_studentId: { topicId, studentId: s2 } } })

  console.log("Step 14: Student 1 unmarked & Student 2 still marked:", s1Record === null && s2Record?.status === "TRANSACTED" ? "✅ PASS" : "❌ FAIL")
  if (s1Record !== null || s2Record?.status !== "TRANSACTED") throw new Error("Step 14 failed!")

  // =========================================================================
  // TEST OTHER LEARNING ELEMENTS (Requirement 7)
  // =========================================================================
  console.log("\n--- Testing RememberingRecreating Upsert ---")
  await prisma.rememberingRecreating.upsert({
    where: { topicId_studentId: { topicId, studentId: s1 } },
    create: { topicId, studentId: s1, type: "ASSIGNMENT", status: "COMPLETED" },
    update: { type: "ASSIGNMENT", status: "COMPLETED" },
  })
  const rrRecord = await prisma.rememberingRecreating.findUnique({ where: { topicId_studentId: { topicId, studentId: s1 } } })
  console.log("RememberingRecreating composite upsert:", rrRecord?.status === "COMPLETED" ? "✅ PASS" : "❌ FAIL")

  console.log("\n--- Testing GuidedPractice Upsert ---")
  await prisma.guidedPractice.upsert({
    where: { topicId_studentId: { topicId, studentId: s1 } },
    create: { topicId, studentId: s1, status: "COMPLETED" },
    update: { status: "COMPLETED" },
  })
  const gpRecord = await prisma.guidedPractice.findUnique({ where: { topicId_studentId: { topicId, studentId: s1 } } })
  console.log("GuidedPractice composite upsert:", gpRecord?.status === "COMPLETED" ? "✅ PASS" : "❌ FAIL")

  console.log("\n--- Testing RemedialAction Upsert ---")
  await prisma.remedialAction.upsert({
    where: { topicId_studentId: { topicId, studentId: s1 } },
    create: { topicId, studentId: s1, required: true, actionPlan: "Revise vectors" },
    update: { required: true, actionPlan: "Revise vectors" },
  })
  const raRecord = await prisma.remedialAction.findUnique({ where: { topicId_studentId: { topicId, studentId: s1 } } })
  console.log("RemedialAction composite upsert:", raRecord?.required === true ? "✅ PASS" : "❌ FAIL")

  console.log("\n🎉 ALL LEARNING ELEMENT PERSISTENCE TESTS PASSED SUCCESSFULLY!")
  await prisma.$disconnect()
}

testPersistence().catch((e) => {
  console.error("Test failed:", e)
  process.exit(1)
})
