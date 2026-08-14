import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function checkDuplicates() {
  console.log("🔍 Checking for duplicate records in learning elements...")

  // 1. CurriculumTransaction
  const ctDuplicates = await prisma.$queryRaw`
    SELECT "topicId", "studentId", COUNT(*) as count
    FROM "CurriculumTransaction"
    GROUP BY "topicId", "studentId"
    HAVING COUNT(*) > 1
  `
  console.log("CurriculumTransaction duplicates:", ctDuplicates)

  // 2. RememberingRecreating
  const rrDuplicates = await prisma.$queryRaw`
    SELECT "topicId", "studentId", COUNT(*) as count
    FROM "RememberingRecreating"
    GROUP BY "topicId", "studentId"
    HAVING COUNT(*) > 1
  `
  console.log("RememberingRecreating duplicates:", rrDuplicates)

  // 3. GuidedPractice
  const gpDuplicates = await prisma.$queryRaw`
    SELECT "topicId", "studentId", COUNT(*) as count
    FROM "GuidedPractice"
    GROUP BY "topicId", "studentId"
    HAVING COUNT(*) > 1
  `
  console.log("GuidedPractice duplicates:", gpDuplicates)

  // 4. EvaluationMark
  const emDuplicates = await prisma.$queryRaw`
    SELECT "evaluationId", "studentId", COUNT(*) as count
    FROM "EvaluationMark"
    GROUP BY "evaluationId", "studentId"
    HAVING COUNT(*) > 1
  `
  console.log("EvaluationMark duplicates:", emDuplicates)

  // 5. RemedialAction
  const raDuplicates = await prisma.$queryRaw`
    SELECT "topicId", "studentId", COUNT(*) as count
    FROM "RemedialAction"
    GROUP BY "topicId", "studentId"
    HAVING COUNT(*) > 1
  `
  console.log("RemedialAction duplicates:", raDuplicates)

  await prisma.$disconnect()
}

checkDuplicates().catch((e) => {
  console.error(e)
  process.exit(1)
})
