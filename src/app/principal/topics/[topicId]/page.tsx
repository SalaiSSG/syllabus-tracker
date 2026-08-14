import { requirePrincipal } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import Link from "next/link"

interface Props {
  params: Promise<{ topicId: string }>
}

export default async function PrincipalTopicInspectionPage({ params }: Props) {
  const user = await requirePrincipal()
  const { topicId } = await params

  // 1. Fetch Topic with complete learning elements, completion requests, approvals, teacher assignments, and audit logs
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    include: {
      chapter: {
        include: {
          subject: {
            include: {
              grade: true,
              teacherAssignments: {
                include: { teacher: true },
              },
            },
          },
        },
      },
      curriculumTransactions: {
        include: { student: { include: { user: true } } },
      },
      rememberingRecreatings: {
        include: { student: { include: { user: true } } },
      },
      guidedPractices: {
        include: { student: { include: { user: true } } },
      },
      evaluations: {
        include: {
          evaluationMarks: {
            include: { student: { include: { user: true } } },
          },
        },
      },
      remedialActions: {
        include: { student: { include: { user: true } } },
      },
      completionRequests: {
        orderBy: { requestedAt: "desc" },
        include: {
          teacher: true,
          completionApprovals: {
            orderBy: { approvedAt: "desc" },
            include: { coordinator: true },
          },
        },
      },
    },
  })

  if (!topic) {
    redirect("/principal/dashboard")
  }

  const subject = topic.chapter.subject
  const grade = subject.grade
  const teacherName = subject.teacherAssignments[0]?.teacher.name || "Unassigned Teacher"

  // School security check
  if (user.schoolId && grade.schoolId !== user.schoolId && user.role !== "ADMIN") {
    redirect("/principal/dashboard?error=UnauthorizedTopicAccess")
  }

  // Fetch Audit Logs for this Topic & its Completion Requests
  const requestIds = topic.completionRequests.map((r) => r.id)
  const auditLogs = await prisma.auditLog.findMany({
    where: {
      OR: [
        { entityId: topic.id },
        { entityId: { in: requestIds } },
      ],
    },
    include: { performedBy: true },
    orderBy: { createdAt: "desc" },
  })

  const totalStudentsInGrade = await prisma.student.count({
    where: { gradeId: grade.id },
  })

  // 1. Curriculum Transaction Summary
  const transactedCount = topic.curriculumTransactions.filter((ct) => ct.status === "TRANSACTED").length
  const ctOnTimeCount = topic.curriculumTransactions.filter((ct) => ct.timingStatus === "ON_TIME").length
  const ctDelayedCount = topic.curriculumTransactions.filter((ct) => ct.timingStatus === "DELAYED").length

  // 2. Remembering & Recreating Summary
  const rrCompletedCount = topic.rememberingRecreatings.filter((rr) => rr.status === "COMPLETED").length
  const rrWorkType = topic.rememberingRecreatings[0]?.type || "ASSIGNMENT"
  const rrOnTimeCount = topic.rememberingRecreatings.filter((rr) => rr.timingStatus === "ON_TIME").length
  const rrDelayedCount = topic.rememberingRecreatings.filter((rr) => rr.timingStatus === "DELAYED").length

  // 3. Guided Practice Summary
  const gpCompletedCount = topic.guidedPractices.filter((gp) => gp.status === "COMPLETED").length
  const gpOnTimeCount = topic.guidedPractices.filter((gp) => gp.timingStatus === "ON_TIME").length
  const gpDelayedCount = topic.guidedPractices.filter((gp) => gp.timingStatus === "DELAYED").length

  // 4. Evaluation Summary
  const evaluationObj = topic.evaluations[0]
  const evalTitle = evaluationObj?.title || "No Evaluation Recorded"
  const evalType = evaluationObj?.type || "UNIT_TEST"
  const evalMaxMarks = evaluationObj?.maxMarks || 100
  const evalMarks = evaluationObj?.evaluationMarks || []

  const presentStudents = evalMarks.filter((m) => m.attendance === "PRESENT")
  const absentStudentsCount = evalMarks.filter((m) => m.attendance === "ABSENT").length

  const avgObtainedMarks =
    presentStudents.length > 0
      ? Math.round(
          (presentStudents.reduce((acc, m) => acc + m.marksObtained, 0) / presentStudents.length) * 10
        ) / 10
      : null

  const avgPercentage =
    presentStudents.length > 0
      ? Math.round(
          (presentStudents.reduce((acc, m) => acc + m.percentage, 0) / presentStudents.length) * 10
        ) / 10
      : null

  // 5. Remedial Action Summary
  const remedialRequiredCount = topic.remedialActions.filter((r) => r.required).length

  const latestReq = topic.completionRequests[0]
  const status = latestReq?.status || "NOT_SUBMITTED"

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        {/* Header Breadcrumb & Topic Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              <Link href="/principal/dashboard" className="hover:underline">
                Dashboard
              </Link>{" "}
              /{" "}
              <Link href={`/principal/grades/${grade.id}`} className="hover:underline">
                {grade.name}
              </Link>{" "}
              /{" "}
              <Link href={`/principal/subjects/${subject.id}`} className="hover:underline">
                {subject.name}
              </Link>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {topic.chapter.title} — {topic.title}
            </h1>
            <div className="text-xs text-slate-500 mt-1">Assigned Teacher: <strong>{teacherName}</strong></div>
          </div>

          <div className="flex items-center space-x-2">
            {status === "APPROVED" && (
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                ✓ APPROVED / COMPLETED
              </span>
            )}
            {status === "PENDING" && (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                ⏳ PENDING APPROVAL
              </span>
            )}
            {status === "REJECTED" && (
              <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-800 dark:bg-red-950 dark:text-red-300">
                ❌ REJECTED
              </span>
            )}
            {status === "NOT_SUBMITTED" && (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                NOT SUBMITTED
              </span>
            )}
          </div>
        </div>

        {/* Workflow History Section */}
        {topic.completionRequests.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Coordinator Approval / Rejection Workflow History
            </h2>

            <div className="space-y-3">
              {topic.completionRequests.map((req) => (
                <div
                  key={req.id}
                  className={`p-4 rounded-lg border text-xs space-y-2 ${
                    req.status === "APPROVED"
                      ? "bg-emerald-50/50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-200"
                      : req.status === "REJECTED"
                      ? "bg-red-50/50 border-red-200 text-red-900 dark:bg-red-950/30 dark:border-red-900 dark:text-red-200"
                      : "bg-slate-50 border-slate-200 text-slate-800 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-200"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                    <span>
                      Request by {req.teacher.name || req.teacher.email} ({new Date(req.requestedAt).toLocaleString()})
                    </span>
                    <span className="uppercase">{req.status}</span>
                  </div>

                  {req.notes && <div className="text-slate-600 dark:text-slate-400">Teacher Notes: &quot;{req.notes}&quot;</div>}

                  {req.completionApprovals.map((app) => (
                    <div key={app.id} className="pt-2 border-t border-slate-200/60 dark:border-slate-800 text-[11px]">
                      <span className="font-semibold">
                        Coordinator {app.coordinator.name || app.coordinator.email} ({new Date(app.approvedAt).toLocaleString()}):
                      </span>{" "}
                      &quot;{app.remarks || req.rejectionReason || "No remarks"}&quot;
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5 Learning Elements Inspection */}
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Topic Learning Elements Inspection (Read-Only)
          </h2>

          {/* Element 1: Curriculum Transaction */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  1. Curriculum Transaction
                </h3>
                <p className="text-xs text-slate-500">Classroom topic delivery and attendance.</p>
              </div>
              <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                {transactedCount} / {totalStudentsInGrade} Students Transacted
              </span>
            </div>

            <div className="flex space-x-4 text-xs font-medium text-slate-600 dark:text-slate-400 pt-1">
              <span>On-Time: <strong className="text-emerald-600">{ctOnTimeCount}</strong></span>
              <span>Delayed: <strong className="text-amber-600">{ctDelayedCount}</strong></span>
            </div>
          </div>

          {/* Element 2: Remembering & Recreating */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  2. Remembering & Recreating
                </h3>
                <p className="text-xs text-slate-500">Student homework, notes, or worksheet completion.</p>
              </div>
              <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                {rrCompletedCount} / {totalStudentsInGrade} Students Completed
              </span>
            </div>

            <div className="flex space-x-4 text-xs font-medium text-slate-600 dark:text-slate-400 pt-1">
              <span>Work Type: <strong className="text-slate-900 dark:text-slate-100 uppercase">{rrWorkType}</strong></span>
              <span>On-Time: <strong className="text-emerald-600">{rrOnTimeCount}</strong></span>
              <span>Delayed: <strong className="text-amber-600">{rrDelayedCount}</strong></span>
            </div>
          </div>

          {/* Element 3: Guided Practice */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  3. Guided Practice
                </h3>
                <p className="text-xs text-slate-500">Teacher-guided Q&A problem solving participation.</p>
              </div>
              <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                {gpCompletedCount} / {totalStudentsInGrade} Students Participated
              </span>
            </div>

            <div className="flex space-x-4 text-xs font-medium text-slate-600 dark:text-slate-400 pt-1">
              <span>On-Time: <strong className="text-emerald-600">{gpOnTimeCount}</strong></span>
              <span>Delayed: <strong className="text-amber-600">{gpDelayedCount}</strong></span>
            </div>
          </div>

          {/* Element 4: Evaluation */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  4. Evaluation & Assessment
                </h3>
                <p className="text-xs text-slate-500">{evalTitle} ({evalType})</p>
              </div>
              <div className="text-right text-xs">
                <span className="text-slate-500">Avg Percentage: </span>
                <span className="text-base font-extrabold text-blue-600 dark:text-blue-400">
                  {avgPercentage !== null ? `${avgPercentage}%` : "N/A"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3 text-xs bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
              <div><span className="text-slate-400 block">Max Marks</span><strong>{evalMaxMarks}</strong></div>
              <div><span className="text-slate-400 block">Avg Marks</span><strong>{avgObtainedMarks !== null ? avgObtainedMarks : "N/A"}</strong></div>
              <div><span className="text-slate-400 block">Attended</span><strong className="text-emerald-600">{presentStudents.length}</strong></div>
              <div><span className="text-slate-400 block">Absent</span><strong className="text-red-500">{absentStudentsCount}</strong></div>
            </div>

            {/* Read-Only Student Marks Table */}
            {evalMarks.length > 0 && (
              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300">
                    <tr>
                      <th className="p-2">Student</th>
                      <th className="p-2">Attendance</th>
                      <th className="p-2">Marks</th>
                      <th className="p-2">Percentage</th>
                      <th className="p-2">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {evalMarks.map((m) => (
                      <tr key={m.id}>
                        <td className="p-2 font-medium">{m.student.user?.name || `Student (${m.student.rollNumber})`}</td>
                        <td className="p-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${m.attendance === "PRESENT" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                            {m.attendance}
                          </span>
                        </td>
                        <td className="p-2">{m.marksObtained} / {evalMaxMarks}</td>
                        <td className="p-2 font-bold text-blue-600">{m.percentage}%</td>
                        <td className="p-2 text-slate-500">{m.remarks || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Element 5: Remedial Action */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  5. Remedial Action
                </h3>
                <p className="text-xs text-slate-500">Targeted support plans for students requiring remediation.</p>
              </div>
              <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                {remedialRequiredCount} Students Requiring Remedial
              </span>
            </div>

            {topic.remedialActions.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {topic.remedialActions.map((rem) => (
                  <div key={rem.id} className="py-2.5 flex items-center justify-between">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {rem.student.user?.name || `Student (${rem.student.rollNumber})`}
                    </div>
                    <div className="text-slate-500 italic max-w-md">
                      Action Plan: &quot;{rem.actionPlan}&quot;
                    </div>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800">
                      {rem.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit Log Table */}
          {auditLogs.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Topic Audit Trail Logs
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300">
                    <tr>
                      <th className="p-2">Action</th>
                      <th className="p-2">Performed By</th>
                      <th className="p-2">Details</th>
                      <th className="p-2">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="p-2 font-mono font-bold text-blue-600 dark:text-blue-400">{log.action}</td>
                        <td className="p-2">{log.performedBy?.name || log.performedBy?.email || "System"}</td>
                        <td className="p-2 text-slate-600 dark:text-slate-400">{log.details}</td>
                        <td className="p-2 text-slate-400">{new Date(log.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  )
}
