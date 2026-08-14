import { requirePrincipal } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import Link from "next/link"

interface Props {
  params: Promise<{ gradeId: string }>
}

export default async function PrincipalGradeOverviewPage({ params }: Props) {
  const user = await requirePrincipal()
  const { gradeId } = await params

  // 1. Fetch Grade with Subjects, Chapters, Topics, and Teacher Assignments
  const grade = await prisma.grade.findUnique({
    where: { id: gradeId },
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

  if (!grade) {
    redirect("/principal/dashboard")
  }

  // School security scope check
  if (user.schoolId && grade.schoolId !== user.schoolId && user.role !== "ADMIN") {
    redirect("/principal/dashboard?error=UnauthorizedGradeAccess")
  }

  // Calculate Subject Details
  const subjectList = grade.subjects.map((sub) => {
    let subTotalTopics = 0
    let subCompletedTopics = 0
    let subPendingCount = 0
    let subInProgressCount = 0

    let subSumEval = 0
    let subCountEval = 0

    let sumChapterEvalAvg = 0
    let countChapterEvalAvg = 0

    sub.chapters.forEach((ch) => {
      let chSumEval = 0
      let chCountEval = 0

      ch.topics.forEach((topic) => {
        subTotalTopics++
        const latestReq = topic.completionRequests[0]
        if (latestReq?.status === "APPROVED") {
          subCompletedTopics++
        } else if (latestReq?.status === "PENDING") {
          subPendingCount++
        } else {
          subInProgressCount++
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
          }
        })
      })

      if (chCountEval > 0) {
        sumChapterEvalAvg += chSumEval / chCountEval
        countChapterEvalAvg++
      }
    })

    const completionPct =
      subTotalTopics > 0 ? Math.round((subCompletedTopics / subTotalTopics) * 100) : 0

    const avgTopicMarks =
      subCountEval > 0 ? Math.round(subSumEval / subCountEval) : null

    const avgChapterMarks =
      countChapterEvalAvg > 0 ? Math.round(sumChapterEvalAvg / countChapterEvalAvg) : null

    const teacherName = sub.teacherAssignments[0]?.teacher.name || "Unassigned"

    return {
      id: sub.id,
      name: sub.name,
      code: sub.code,
      teacherName,
      completionPct,
      completedTopics: subCompletedTopics,
      totalTopics: subTotalTopics,
      pendingCount: subPendingCount,
      inProgressCount: subInProgressCount,
      avgTopicMarks,
      avgChapterMarks,
    }
  })

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              <Link href="/principal/dashboard" className="hover:underline">
                Principal Dashboard
              </Link>{" "}
              / Grade Oversight
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {grade.name} Executive Academic Overview
            </h1>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {subjectList.map((sub) => (
            <div
              key={sub.id}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {sub.code || "SUBJECT"}
                  </span>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {sub.name}
                  </h2>
                  <div className="text-xs text-slate-500">Assigned Teacher: {sub.teacherName}</div>
                </div>

                {sub.pendingCount > 0 && (
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    ⏳ {sub.pendingCount} Pending Approvals
                  </span>
                )}
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-slate-600 dark:text-slate-400">Syllabus Completion</span>
                  <span className="text-blue-600 dark:text-blue-400 font-bold">
                    {sub.completionPct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${sub.completionPct}%` }}
                  />
                </div>
              </div>

              {/* Statistics Grid */}
              <div className="grid grid-cols-4 gap-2 pt-2 text-xs border-t border-slate-100 dark:border-slate-800">
                <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">
                  <div className="text-slate-400 text-[10px]">Approved</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {sub.completedTopics} / {sub.totalTopics}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">
                  <div className="text-slate-400 text-[10px]">In Progress</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {sub.inProgressCount}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">
                  <div className="text-slate-400 text-[10px]">Avg Topic</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {sub.avgTopicMarks !== null ? `${sub.avgTopicMarks}%` : "N/A"}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">
                  <div className="text-slate-400 text-[10px]">Avg Chapter</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {sub.avgChapterMarks !== null ? `${sub.avgChapterMarks}%` : "N/A"}
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  href={`/principal/subjects/${sub.id}`}
                  className="block w-full text-center rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
                >
                  Inspect Subject Syllabus & Topics →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  )
}
