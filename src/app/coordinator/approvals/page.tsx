import { requireCoordinator } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"
import Link from "next/link"

export default async function CompletionApprovalQueuePage() {
  const user = await requireCoordinator()

  // 1. Fetch assigned Grade IDs for Coordinator
  const assignedGradeIds =
    user.role === "ADMIN"
      ? (await prisma.grade.findMany({ select: { id: true } })).map((g) => g.id)
      : (
          await prisma.coordinatorAssignment.findMany({
            where: { coordinatorId: user.id },
            select: { gradeId: true },
          })
        ).map((a) => a.gradeId)

  // 2. Fetch Pending Completion Requests for these Grades
  const pendingRequests = await prisma.completionRequest.findMany({
    where: {
      status: "PENDING",
      topic: {
        chapter: {
          subject: {
            gradeId: { in: assignedGradeIds },
          },
        },
      },
    },
    include: {
      teacher: true,
      topic: {
        include: {
          chapter: {
            include: {
              subject: {
                include: {
                  grade: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { requestedAt: "desc" },
  })

  const requestList = pendingRequests.map((r) => ({
    id: r.id,
    topicTitle: r.topic.title,
    topicCode: r.topic.code,
    subjectName: r.topic.chapter.subject.name,
    gradeName: r.topic.chapter.subject.grade.name,
    teacherName: r.teacher.name || r.teacher.email,
    submittedDate: new Date(r.requestedAt).toLocaleDateString() + " " + new Date(r.requestedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    notes: r.notes,
  }))

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              <Link href="/coordinator/dashboard" className="hover:underline">
                Dashboard
              </Link>{" "}
              / Approval Queue
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Topic Completion Approval Queue
            </h1>
          </div>

          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            ⏳ {requestList.length} Pending Approval{requestList.length === 1 ? "" : "s"}
          </span>
        </div>

        {requestList.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="text-3xl mb-2">🎉</div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              No Pending Topic Approvals
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              All submitted topic completion requests have been reviewed and processed.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 uppercase font-semibold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="p-4">Topic Title</th>
                    <th className="p-4">Subject</th>
                    <th className="p-4">Grade</th>
                    <th className="p-4">Submitted By</th>
                    <th className="p-4">Submitted Date</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {requestList.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{req.topicTitle}</div>
                        {req.topicCode && (
                          <span className="text-[10px] text-slate-400 font-mono">{req.topicCode}</span>
                        )}
                      </td>
                      <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">{req.subjectName}</td>
                      <td className="p-4 font-semibold text-blue-600 dark:text-blue-400">{req.gradeName}</td>
                      <td className="p-4 text-slate-600 dark:text-slate-400">{req.teacherName}</td>
                      <td className="p-4 text-slate-500">{req.submittedDate}</td>
                      <td className="p-4">
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          ⏳ PENDING APPROVAL
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <Link
                          href={`/coordinator/approvals/${req.id}`}
                          className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition-colors"
                        >
                          REVIEW →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  )
}
