import { requireTeacher } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import Link from "next/link"

interface Props {
  params: Promise<{ subjectId: string }>
}

export default async function SubjectDetailPage({ params }: Props) {
  const user = await requireTeacher()
  const { subjectId } = await params

  // 1. Server-side Assignment Validation
  const subject = await prisma.subject.findUnique({
    where: { id: subjectId },
    include: {
      grade: true,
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

              // Last activity trace across elements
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
    redirect("/teacher/subjects")
  }

  // Ensure teacher has assignment for this grade and subject
  if (user.role !== "ADMIN") {
    const assignment = await prisma.teacherAssignment.findFirst({
      where: {
        teacherId: user.id,
        gradeId: subject.gradeId,
        subjectId: subject.id,
      },
    })
    if (!assignment) {
      redirect("/teacher/subjects?error=UnauthorizedSubjectAccess")
    }
  }

  // Compute chapter metrics
  const chapterDetails = subject.chapters.map((ch) => {
    const totalTopics = ch.topics.length
    let completedTopics = 0
    let sumEvalMarks = 0
    let countEvals = 0

    const topicList = ch.topics.map((t) => {
      const latestReq = t.completionRequests[0]
      const latestApproval = latestReq?.completionApprovals[0]

      let status = "NOT_STARTED"

      if (latestReq?.status === "APPROVED") {
        status = "COMPLETED"
        completedTopics++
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

      // Calculate Topic Average Evaluation
      let topicEvalSum = 0
      let topicEvalCount = 0
      t.evaluations.forEach((ev) => {
        ev.evaluationMarks.forEach((m) => {
          topicEvalSum += m.percentage
          topicEvalCount++
        })
      })

      const topicAvgEval =
        topicEvalCount > 0 ? Math.round(topicEvalSum / topicEvalCount) : 0

      if (topicEvalCount > 0) {
        sumEvalMarks += topicAvgEval
        countEvals++
      }

      // Calculate last activity date
      const dates = [
        t.curriculumTransactions[0]?.updatedAt,
        t.rememberingRecreatings[0]?.updatedAt,
        t.guidedPractices[0]?.updatedAt,
        latestReq?.requestedAt,
      ].filter(Boolean) as Date[]

      const lastActivity =
        dates.length > 0
          ? new Date(Math.max(...dates.map((d) => d.getTime()))).toLocaleDateString()
          : "No activity"

      const rejectionReason =
        latestReq?.status === "REJECTED"
          ? latestReq.rejectionReason || latestApproval?.remarks
          : null

      const rejectionDate =
        latestReq?.status === "REJECTED" && latestReq?.updatedAt
          ? new Date(latestReq.updatedAt).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short",
            })
          : null

      const approvalDate =
        latestReq?.status === "APPROVED" && (latestApproval?.approvedAt || latestReq?.updatedAt)
          ? new Date(latestApproval?.approvedAt || latestReq.updatedAt).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short",
            })
          : null

      return {
        id: t.id,
        title: t.title,
        code: t.code,
        status,
        topicAvgEval,
        lastActivity,
        approvalStatus: latestReq?.status || "NOT_SUBMITTED",
        rejectionReason,
        rejectionDate,
        approvalDate,
      }
    })

    const completionPct =
      totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0
    const avgChapterEval = countEvals > 0 ? Math.round(sumEvalMarks / countEvals) : 0

    return {
      id: ch.id,
      title: ch.title,
      totalTopics,
      completedTopics,
      completionPct,
      avgChapterEval,
      topics: topicList,
    }
  })

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        {/* Header Breadcrumb & Subject Info */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              <Link href="/teacher/subjects" className="hover:underline">
                My Subjects
              </Link>{" "}
              / {subject.grade.name}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {subject.grade.name} — {subject.name}
            </h1>
          </div>
        </div>

        {/* Chapters List */}
        <div className="space-y-6">
          {chapterDetails.map((ch) => (
            <div
              key={ch.id}
              className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden"
            >
              {/* Chapter Summary Header */}
              <div className="bg-slate-50 p-4 border-b border-slate-200 dark:bg-slate-950 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {ch.title}
                  </h2>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {ch.completedTopics} of {ch.totalTopics} Topics Approved ({ch.completionPct}%)
                  </div>
                </div>

                <div className="flex items-center space-x-4 text-xs font-medium">
                  <div className="text-right">
                    <span className="text-slate-500">Avg Eval Score:</span>{" "}
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {ch.avgChapterEval > 0 ? `${ch.avgChapterEval}%` : "N/A"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Topics List Table */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {ch.topics.map((top) => (
                  <div
                    key={top.id}
                    className={`p-4 transition-colors flex flex-col space-y-2 ${
                      top.status === "REJECTED"
                        ? "bg-red-50/40 dark:bg-red-950/20 hover:bg-red-50/80 dark:hover:bg-red-950/40"
                        : "hover:bg-slate-50/50 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <Link
                            href={`/teacher/topics/${top.id}`}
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
                          Last activity: {top.lastActivity}
                          {top.approvalDate && ` • Approved ${top.approvalDate}`}
                        </div>
                      </div>

                      <div className="flex items-center space-x-4 text-xs">
                        {/* Topic Evaluation Score */}
                        <div className="text-right hidden sm:block">
                          <div className="text-slate-400 text-[10px]">Avg Mark</div>
                          <div className="font-semibold">
                            {top.topicAvgEval > 0 ? `${top.topicAvgEval}%` : "—"}
                          </div>
                        </div>

                        {/* Status Badge */}
                        <StatusBadge status={top.status} />

                        <Link
                          href={`/teacher/topics/${top.id}`}
                          className={`rounded px-3 py-1 text-xs font-semibold shadow-sm transition-colors ${
                            top.status === "REJECTED"
                              ? "bg-red-600 text-white hover:bg-red-700 font-bold"
                              : "border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                          }`}
                        >
                          {top.status === "REJECTED" ? "Review & Correct →" : "Open Workspace →"}
                        </Link>
                      </div>
                    </div>

                    {/* Prominent Rejection Banner for Rejected Topics */}
                    {top.status === "REJECTED" && top.rejectionReason && (
                      <div className="mt-2 rounded-lg border border-red-200 bg-red-100/60 p-3 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/80 dark:text-red-200 flex flex-col space-y-1">
                        <div className="flex items-center justify-between font-bold text-red-800 dark:text-red-300">
                          <span>❌ REJECTED BY COORDINATOR</span>
                          {top.rejectionDate && <span className="text-[11px] font-normal text-red-700 dark:text-red-400">{top.rejectionDate}</span>}
                        </div>
                        <div>
                          <strong className="font-semibold">Coordinator Feedback:</strong> &quot;{top.rejectionReason}&quot;
                        </div>
                      </div>
                    )}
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

function StatusBadge({ status }: { status: string }) {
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
