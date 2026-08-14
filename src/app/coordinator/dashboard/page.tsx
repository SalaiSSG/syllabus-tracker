import { requireCoordinator } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"
import Link from "next/link"

export default async function CoordinatorDashboard() {
  const user = await requireCoordinator()

  // 1. Fetch assigned Grades for this Coordinator
  const assignedGradeIds =
    user.role === "ADMIN"
      ? (await prisma.grade.findMany({ select: { id: true } })).map((g) => g.id)
      : (
          await prisma.coordinatorAssignment.findMany({
            where: { coordinatorId: user.id },
            select: { gradeId: true },
          })
        ).map((a) => a.gradeId)

  // 2. Fetch Grades with Subjects, Chapters, Topics, and Evaluations
  const grades = await prisma.grade.findMany({
    where: { id: { in: assignedGradeIds } },
    include: {
      subjects: {
        include: {
          teacherAssignments: {
            include: {
              teacher: true,
            },
          },
          chapters: {
            include: {
              topics: {
                include: {
                  completionRequests: {
                    orderBy: { requestedAt: "desc" },
                  },
                  evaluations: {
                    include: {
                      evaluationMarks: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  })

  // 3. Overall Top-level Metrics & Grade-wise Aggregation
  let grandTotalTopics = 0
  let grandCompletedTopics = 0
  let grandPendingTopics = 0
  let grandInProgressTopics = 0

  let grandSumEvalPct = 0
  let grandCountEval = 0

  const gradeSummaries = grades.map((g) => {
    let gradeTotalTopics = 0
    let gradeCompletedTopics = 0
    let gradePendingTopics = 0

    let gradeSumEvalPct = 0
    let gradeCountEval = 0

    const subjectSummaries = g.subjects.map((sub) => {
      let subTotalTopics = 0
      let subCompletedTopics = 0
      let subPendingTopics = 0

      let subSumEval = 0
      let subCountEval = 0

      sub.chapters.forEach((ch) => {
        ch.topics.forEach((topic) => {
          subTotalTopics++
          gradeTotalTopics++
          grandTotalTopics++

          const latestReq = topic.completionRequests[0]
          if (latestReq?.status === "APPROVED") {
            subCompletedTopics++
            gradeCompletedTopics++
            grandCompletedTopics++
          } else if (latestReq?.status === "PENDING") {
            subPendingTopics++
            gradePendingTopics++
            grandPendingTopics++
          } else {
            grandInProgressTopics++
          }

          // Evaluations
          topic.evaluations.forEach((ev) => {
            if (ev.evaluationMarks.length > 0) {
              const topicAvg =
                ev.evaluationMarks.reduce((acc, m) => acc + m.percentage, 0) /
                ev.evaluationMarks.length

              subSumEval += topicAvg
              subCountEval++
              gradeSumEvalPct += topicAvg
              gradeCountEval++
              grandSumEvalPct += topicAvg
              grandCountEval++
            }
          })
        })
      })

      const subCompletionPct =
        subTotalTopics > 0 ? Math.round((subCompletedTopics / subTotalTopics) * 100) : 0

      const subAvgMark =
        subCountEval > 0 ? Math.round(subSumEval / subCountEval) : null

      const teacherName = sub.teacherAssignments[0]?.teacher.name || "Unassigned"

      return {
        id: sub.id,
        name: sub.name,
        code: sub.code,
        teacherName,
        completionPct: subCompletionPct,
        completedTopics: subCompletedTopics,
        totalTopics: subTotalTopics,
        pendingCount: subPendingTopics,
        avgMark: subAvgMark,
      }
    })

    const gradeCompletionPct =
      gradeTotalTopics > 0 ? Math.round((gradeCompletedTopics / gradeTotalTopics) * 100) : 0

    const gradeAvgEval =
      gradeCountEval > 0 ? Math.round(gradeSumEvalPct / gradeCountEval) : null

    return {
      id: g.id,
      name: g.name,
      level: g.level,
      completionPct: gradeCompletionPct,
      completedTopics: gradeCompletedTopics,
      totalTopics: gradeTotalTopics,
      pendingTopics: gradePendingTopics,
      avgEval: gradeAvgEval,
      subjects: subjectSummaries,
    }
  })

  const overallCompletionPct =
    grandTotalTopics > 0 ? Math.round((grandCompletedTopics / grandTotalTopics) * 100) : 0

  const overallAvgEval =
    grandCountEval > 0 ? Math.round(grandSumEvalPct / grandCountEval) : null

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Academic Coordinator Dashboard
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Syllabus Completion Monitoring & Topic Approval Queue
            </p>
          </div>

          <Link
            href="/coordinator/approvals"
            className="rounded-md bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-amber-700 transition-colors flex items-center space-x-1.5"
          >
            <span>⏳ View Pending Approvals</span>
            {grandPendingTopics > 0 && (
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                {grandPendingTopics}
              </span>
            )}
          </Link>
        </div>

        {/* Top-Level Summary Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Overall Completion</div>
            <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-1">
              {overallCompletionPct}%
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {grandCompletedTopics} / {grandTotalTopics} topics
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Completed Topics</div>
            <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
              {grandCompletedTopics}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Approved by Coordinator</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Pending Approval</div>
            <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
              {grandPendingTopics}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Awaiting Review</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Topics In Progress</div>
            <div className="text-2xl font-extrabold text-slate-700 dark:text-slate-300 mt-1">
              {grandInProgressTopics}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Active delivery</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Avg Evaluation</div>
            <div className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">
              {overallAvgEval !== null ? `${overallAvgEval}%` : "N/A"}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Student assessment avg</div>
          </div>
        </div>

        {/* Grade-wise Academic Breakdown */}
        <div className="space-y-6 pt-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Grade-Wise Academic Progress
          </h2>

          {gradeSummaries.map((g) => (
            <div
              key={g.id}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex items-center space-x-3">
                  <Link
                    href={`/coordinator/grades/${g.id}`}
                    className="text-xl font-bold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400 transition-colors"
                  >
                    {g.name} Overview →
                  </Link>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    {g.completionPct}% Complete
                  </span>
                </div>

                <div className="text-xs text-slate-500">
                  {g.completedTopics} of {g.totalTopics} Topics Approved
                </div>
              </div>

              {/* Subject Breakdown Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {g.subjects.map((sub) => (
                  <Link
                    key={sub.id}
                    href={`/coordinator/subjects/${sub.id}`}
                    className="group block rounded-lg border border-slate-100 bg-slate-50 p-4 hover:border-blue-500 hover:shadow-sm transition-all dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-bold text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
                        {sub.name}
                      </span>
                      {sub.pendingCount > 0 && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          {sub.pendingCount} Pending
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 mb-3">Teacher: {sub.teacherName}</div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Completion</span>
                        <span className="font-bold text-blue-600 dark:text-blue-400">
                          {sub.completionPct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-blue-600 transition-all duration-300"
                          style={{ width: `${sub.completionPct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-400 pt-1">
                        <span>Topics: {sub.completedTopics}/{sub.totalTopics}</span>
                        <span>Avg Mark: {sub.avgMark !== null ? `${sub.avgMark}%` : "N/A"}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  )
}
