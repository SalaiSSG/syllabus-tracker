import { requireCoordinator } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ApprovalActionButtons } from "@/components/coordinator/ApprovalActionButtons"

interface Props {
  params: Promise<{ requestId: string }>
}

export default async function ReviewTopicPage({ params }: Props) {
  const user = await requireCoordinator()
  const { requestId } = await params

  // 1. Fetch CompletionRequest with Topic, Chapter, Subject, Grade, Teacher, and 5 Learning Elements
  const request = await prisma.completionRequest.findUnique({
    where: { id: requestId },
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
        },
      },
    },
  })

  if (!request) {
    redirect("/coordinator/approvals")
  }

  const topic = request.topic
  const subject = topic.chapter.subject
  const grade = subject.grade

  // 2. Security Check for Coordinator Assignment
  if (user.role !== "ADMIN") {
    const assignment = await prisma.coordinatorAssignment.findFirst({
      where: {
        coordinatorId: user.id,
        gradeId: grade.id,
      },
    })

    if (!assignment) {
      redirect("/coordinator/approvals?error=UnauthorizedAccess")
    }
  }

  // Fetch all students in this Grade to calculate complete ratios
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

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        {/* Header Breadcrumb & Topic Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              <Link href="/coordinator/approvals" className="hover:underline">
                Approval Queue
              </Link>{" "}
              / {grade.name} / {subject.name}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {topic.chapter.title} — {topic.title}
            </h1>
            <div className="text-xs text-slate-500 mt-1 flex items-center space-x-3">
              <span>Teacher: <strong>{request.teacher.name || request.teacher.email}</strong></span>
              <span>•</span>
              <span>Submitted: {new Date(request.requestedAt).toLocaleString()}</span>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {request.status === "APPROVED" && (
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                ✓ APPROVED
              </span>
            )}
            {request.status === "PENDING" && (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                ⏳ PENDING APPROVAL
              </span>
            )}
            {request.status === "REJECTED" && (
              <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-800 dark:bg-red-950 dark:text-red-300">
                ✖ REJECTED
              </span>
            )}
          </div>
        </div>

        {/* 5 Learning Elements Inspection Sections */}
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Topic Learning Elements Inspection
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
        </div>

        {/* Bottom Approval / Rejection Action Area */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <ApprovalActionButtons
            requestId={request.id}
            initialStatus={request.status}
            initialRejectionReason={request.rejectionReason}
          />
        </div>
      </div>
    </AppShell>
  )
}
