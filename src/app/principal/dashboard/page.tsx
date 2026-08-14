import { requirePrincipal } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"
import Link from "next/link"

export default async function PrincipalDashboard() {
  const user = await requirePrincipal()

  // Filter by user's schoolId if available
  const schoolFilter = user.schoolId ? { schoolId: user.schoolId } : {}

  // 1. Fetch all Grades belonging to the school with Subjects, Chapters, Topics, and Teacher Assignments
  const grades = await prisma.grade.findMany({
    where: schoolFilter,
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
    orderBy: { level: "asc" },
  })

  // 2. Executive Aggregations
  const totalGrades = grades.length
  let totalSubjects = 0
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
    let gradeInProgressTopics = 0

    let gradeSumEvalPct = 0
    let gradeCountEval = 0

    const subjectSummaries = g.subjects.map((sub) => {
      totalSubjects++
      let subTotalTopics = 0
      let subCompletedTopics = 0
      let subPendingTopics = 0
      let subInProgressTopics = 0

      let subSumEval = 0
      let subCountEval = 0

      let subChapterSumEval = 0
      let subChapterCountEval = 0

      sub.chapters.forEach((ch) => {
        let chSumEval = 0
        let chCountEval = 0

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
            subInProgressTopics++
            gradeInProgressTopics++
            grandInProgressTopics++
          }

          topic.evaluations.forEach((ev) => {
            if (ev.evaluationMarks.length > 0) {
              const topicAvg =
                ev.evaluationMarks.reduce((acc, m) => acc + m.percentage, 0) /
                ev.evaluationMarks.length

              subSumEval += topicAvg
              subCountEval++
              chSumEval += topicAvg
              chCountEval++

              gradeSumEvalPct += topicAvg
              gradeCountEval++
              grandSumEvalPct += topicAvg
              grandCountEval++
            }
          })
        })

        if (chCountEval > 0) {
          subChapterSumEval += chSumEval / chCountEval
          subChapterCountEval++
        }
      })

      const subCompletionPct =
        subTotalTopics > 0 ? Math.round((subCompletedTopics / subTotalTopics) * 100) : 0

      const avgTopicMarks =
        subCountEval > 0 ? Math.round(subSumEval / subCountEval) : null

      const avgChapterMarks =
        subChapterCountEval > 0 ? Math.round(subChapterSumEval / subChapterCountEval) : null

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
        inProgressCount: subInProgressTopics,
        avgTopicMarks,
        avgChapterMarks,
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
      inProgressTopics: gradeInProgressTopics,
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
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Executive Academic Oversight Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            School-wide Syllabus Progress, Academic Performance & Executive Metrics
          </p>
        </div>

        {/* Top-Level Executive Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-7 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 col-span-2 md:col-span-1">
            <div className="text-xs text-slate-500 font-medium">Overall Syllabus</div>
            <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-1">
              {overallCompletionPct}%
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Completion rate</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 font-medium">Total Grades</div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
              {totalGrades}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Active grade levels</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 font-medium">Total Subjects</div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
              {totalSubjects}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Academic courses</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 font-medium">Topics Completed</div>
            <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
              {grandCompletedTopics}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Coordinator approved</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 font-medium">Pending Approval</div>
            <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
              {grandPendingTopics}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Under review</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 font-medium">Topics In Progress</div>
            <div className="text-2xl font-extrabold text-slate-700 dark:text-slate-300 mt-1">
              {grandInProgressTopics}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Active delivery</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 col-span-2 md:col-span-1">
            <div className="text-xs text-slate-500 font-medium">Avg Evaluation</div>
            <div className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">
              {overallAvgEval !== null ? `${overallAvgEval}%` : "N/A"}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">School assessment avg</div>
          </div>
        </div>

        {/* Grade-Wise Academic Overview */}
        <div className="space-y-6 pt-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            School Grade & Subject Academic Overview
          </h2>

          {gradeSummaries.map((g) => (
            <div
              key={g.id}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex items-center space-x-3">
                  <Link
                    href={`/principal/grades/${g.id}`}
                    className="text-xl font-bold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400 transition-colors"
                  >
                    {g.name} Academic Overview →
                  </Link>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    {g.completionPct}% Complete
                  </span>
                </div>

                <div className="text-xs text-slate-500">
                  {g.completedTopics} of {g.totalTopics} Topics Approved
                </div>
              </div>

              {/* Subject Academic Overview Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {g.subjects.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-lg border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <Link
                        href={`/principal/subjects/${sub.id}`}
                        className="text-base font-bold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400 transition-colors"
                      >
                        {sub.name}
                      </Link>
                      {sub.pendingCount > 0 && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          ⏳ {sub.pendingCount} Pending
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">Teacher: {sub.teacherName}</div>

                    <div className="space-y-1 text-xs">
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
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 text-[11px] border-t border-slate-200/60 dark:border-slate-800">
                      <div>
                        <span className="text-slate-400 block">Topics</span>
                        <strong className="text-slate-800 dark:text-slate-200">{sub.completedTopics} / {sub.totalTopics}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">In Progress</span>
                        <strong className="text-slate-800 dark:text-slate-200">{sub.inProgressCount}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Avg Topic Marks</span>
                        <strong className="text-slate-800 dark:text-slate-200">{sub.avgTopicMarks !== null ? `${sub.avgTopicMarks}%` : "N/A"}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Avg Chapter Marks</span>
                        <strong className="text-slate-800 dark:text-slate-200">{sub.avgChapterMarks !== null ? `${sub.avgChapterMarks}%` : "N/A"}</strong>
                      </div>
                    </div>

                    <div className="pt-1">
                      <Link
                        href={`/principal/subjects/${sub.id}`}
                        className="block w-full text-center rounded bg-slate-200 dark:bg-slate-800 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
                      >
                        Inspect Subject Syllabus →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  )
}
