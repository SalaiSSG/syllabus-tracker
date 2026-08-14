import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function auditE2ECalculations() {
  console.log("=========================================================================")
  console.log("🔍 STARTING END-TO-END AUDIT OF SYLLABUS & EVALUATION CALCULATIONS")
  console.log("=========================================================================\n")

  // Fetch all schools
  const schools = await prisma.school.findMany()
  console.log(`Found ${schools.length} School(s) in Database.`)

  let defectCount = 0

  for (const school of schools) {
    console.log(`\n--- Auditing School: ${school.name} (${school.id}) ---`)

    // Fetch all Teacher Assignments
    const teacherAssignments = await prisma.teacherAssignment.findMany({
      include: {
        teacher: true,
        grade: true,
        subject: {
          include: {
            chapters: {
              include: {
                topics: {
                  include: {
                    completionRequests: { orderBy: { requestedAt: "desc" } },
                    evaluations: { include: { evaluationMarks: true } },
                  },
                },
              },
            },
          },
        },
      },
    })

    console.log(`Checking ${teacherAssignments.length} Teacher Assignment(s)...`)

    for (const ta of teacherAssignments) {
      const subject = ta.subject
      let totalTopics = 0
      let completedTopicsLatest = 0
      let completedTopicsSome = 0

      subject.chapters.forEach((ch) => {
        ch.topics.forEach((top) => {
          totalTopics++
          const latestReq = top.completionRequests[0]
          if (latestReq?.status === "APPROVED") {
            completedTopicsLatest++
          }
          if (top.completionRequests.some((r) => r.status === "APPROVED")) {
            completedTopicsSome++
          }
        })
      })

      const completionLatestPct = totalTopics > 0 ? Math.round((completedTopicsLatest / totalTopics) * 100) : 0
      const completionSomePct = totalTopics > 0 ? Math.round((completedTopicsSome / totalTopics) * 100) : 0

      console.log(`Subject: ${subject.name} (${ta.grade.name}) | Topics: ${totalTopics} | Approved (Latest): ${completedTopicsLatest} (${completionLatestPct}%) | Approved (Some): ${completedTopicsSome} (${completionSomePct}%)`)

      if (completedTopicsLatest !== completedTopicsSome) {
        console.warn(`⚠️ DISCREPANCY DETECTED: Latest approval count (${completedTopicsLatest}) differs from historical 'some' approval count (${completedTopicsSome})!`)
        defectCount++
      }
    }
  }

  console.log("\n=========================================================================")
  console.log(`AUDIT COMPLETE: ${defectCount} calculation discrepancies / defects identified.`)
  console.log("=========================================================================")

  await prisma.$disconnect()
}

auditE2ECalculations().catch((e) => {
  console.error("Audit failed:", e)
  process.exit(1)
})
