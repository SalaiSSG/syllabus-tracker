import { requirePrincipal } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import Link from "next/link"

interface Props {
  params: Promise<{ subjectId: string }>
}

export default async function PrincipalSubjectOverviewPage({ params }: Props) {
  const user = await requirePrincipal()
  const { subjectId } = await params

  // 1. Fetch Subject with Grade, Chapters, Topics, and Teacher Assignments
  const subject = await prisma.subject.findUnique({
    where: { id: subjectId },
    include: {
      grade: true,
      teacherAssignments: {
        include: {
          teacher: true,
        },
      },
      chapters: {
        orderBy: { order: "asc" },
        include: {
          topics: {
            orderBy: { order: "asc" },
            include: {
              completionRequests: {
                orderBy: { requestedAt: "desc" },
                take: 1,
                include: {
                  completionApprovals: {
                    orderBy: { approvedAt: "desc" },
                    include: { coordinator: true },
                    take: 1,
                  },
                },
              },
              evaluations: {
                include: {
                  evaluationMarks: true,
                },
              },
              curriculumTransactions: { orderBy: { updatedAt: "desc" }, take: 1 },
              rememberingRecreatings: { orderBy: { updatedAt: "desc" }, take: 1 },
              guidedPractices: { orderBy: { updatedAt: "desc" }, take: 1 },
            },
          },
        },
      },
    },
  })

  if (!subject) {
    redirect("/principal/dashboard")
  }

  // School security check
  if (user.schoolId && subject.grade.schoolId !== user.schoolId && user.role !== "ADMIN") {
    redirect("/principal/dashboard?error=UnauthorizedSubjectAccess")
  }

  const teacherName = subject.teacherAssignments[0]?.teacher.name || "Unassigned Teacher"

  let subjectTotalTopics = 0
  let subjectCompletedTopics = 0

  const chapterDetails = subject.chapters.map((ch) => {
    const chTotalTopics = ch.topics.length
    let chCompletedTopics = 0
    let chSumEval = 0
    let chCountEval = 0

    const topicList = ch.topics.map((t) => {
      subjectTotalTopics++
      const latestReq = t.completionRequests[0]
      const latestApproval = latestReq?.completionApprovals[0]
      let status = "NOT_STARTED"

      if (latestReq?.status === "APPROVED") {
        status = "COMPLETED"
        chCompletedTopics++
        subjectCompletedTopics++
      } else if (latestReq?.status === "PENDING") {
        status = "PENDING_APPROVAL"
      } else if (latestReq?.status === "REJECTED") {
        status = "REJECTED"
      } else if (
        t.curriculumTransactions.length > 0 ||
        t.rememberingRecreatings.length > 0 ||
        t.guidedPractices.length > 0 ||
        t.evaluations.length > 0
      ) {
        status = "IN_PROGRESS"
      }

      // Topic Eval Avg
      let topicEvalSum = 0
      let topicEvalCount = 0
      t.evaluations.forEach((ev) => {
        ev.evaluationMarks.forEach((m) => {
          topicEvalSum += m.percentage
          topicEvalCount++
        })
      })

      const topicAvgEval =
        topicEvalCount > 0 ? Math.round(topicEvalSum / topicEvalCount) : null

      if (topicEvalCount > 0) {
        chSumEval += topicAvgEval!
        chCountEval++
      }

      const dates = [
        t.curriculumTransactions[0]?.updatedAt,
        t.rememberingRecreatings[0]?.updatedAt,
        t.guidedPractices[0]?.updatedAt,
        latestReq?.requestedAt,
      ].filter(Boolean) as Date[]

      const lastUpdated =
        dates.length > 0
          ? new Date(Math.max(...dates.map((d) => d.getTime()))).toLocaleDateString()
          : "No activity"

      const rejectionReason =
        latestReq?.status === "REJECTED"
          ? latestReq.rejectionReason || latestApproval?.remarks
          : null

      return {
        id: t.id,
        title: t.title,
        code: t.code,
        status,
        topicAvgEval,
        lastUpdated,
        rejectionReason,
      }
    })

    const chCompletionPct =
      chTotalTopics > 0 ? Math.round((chCompletedTopics / chTotalTopics) * 100) : 0
    const chAvgMarks = chCountEval > 0 ? Math.round(chSumEval / chCountEval) : null

    return {
      id: ch.id,
      title: ch.title,
      chTotalTopics,
      chCompletedTopics,
      chCompletionPct,
      chAvgMarks,
      topics: topicList,
    }
  })

  const overallCompletionPct =
    subjectTotalTopics > 0
      ? Math.round((subjectCompletedTopics / subjectTotalTopics) * 100)
      : 0

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              <Link href="/principal/dashboard" className="hover:underline">
                Dashboard
              </Link>{" "}
              /{" "}
              <Link href={`/principal/grades/${subject.gradeId}`} className="hover:underline">
                {subject.grade.name}
              </Link>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {subject.grade.name} — {subject.name}
            </h1>
            <div className="text-xs text-slate-500 mt-1">Assigned Teacher: {teacherName}</div>
          </div>

          <div className="text-right">
            <div className="text-xs text-slate-500">Overall Subject Progress</div>
            <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400">
              {overallCompletionPct}%
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Chapter Syllabus Progress</h2>

          {chapterDetails.map((ch) => (
            <div
              key={ch.id}
              className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden"
            >
              <div className="bg-slate-50 p-4 border-b border-slate-200 dark:bg-slate-950 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {ch.title}
                  </h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Completion: {ch.chCompletionPct}% ({ch.chCompletedTopics} / {ch.chTotalTopics} Topics Approved)
                  </div>
                </div>

                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Avg Chapter Marks:{" "}
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {ch.chAvgMarks !== null ? `${ch.chAvgMarks}%` : "N/A"}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {ch.topics.map((top) => (
                  <div
                    key={top.id}
                    className="p-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <Link
                          href={`/principal/topics/${top.id}`}
                          className="font-semibold text-sm text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                        >
                          {top.title}
                        </Link>
                        {top.code && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800">
                            {top.code}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        Teacher: {teacherName} • Last updated: {top.lastUpdated}
                      </div>
                      {top.status === "REJECTED" && top.rejectionReason && (
                        <div className="text-xs text-red-600 dark:text-red-400 mt-1">
                          Coordinator Feedback: &quot;{top.rejectionReason}&quot;
                        </div>
                      )}
                    </div>

                    <div className="flex items-center space-x-4 text-xs">
                      <div className="text-right hidden sm:block">
                        <div className="text-slate-400 text-[10px]">Avg Mark</div>
                        <div className="font-semibold">
                          {top.topicAvgEval !== null ? `${top.topicAvgEval}%` : "N/A"}
                        </div>
                      </div>

                      <TopicStatusBadge status={top.status} />

                      <Link
                        href={`/principal/topics/${top.id}`}
                        className="rounded border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Inspect Details →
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

function TopicStatusBadge({ status }: { status: string }) {
  switch (status) {
    case "COMPLETED":
      return (
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          ✓ COMPLETED
        </span>
      )
    case "PENDING_APPROVAL":
      return (
        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          ⏳ PENDING APPROVAL
        </span>
      )
    case "REJECTED":
      return (
        <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-extrabold text-red-800 dark:bg-red-950 dark:text-red-300">
          ❌ REJECTED
        </span>
      )
    case "IN_PROGRESS":
      return (
        <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
          ⚙ IN PROGRESS
        </span>
      )
    case "NOT_STARTED":
    default:
      return (
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
          NOT STARTED
        </span>
      )
  }
}
