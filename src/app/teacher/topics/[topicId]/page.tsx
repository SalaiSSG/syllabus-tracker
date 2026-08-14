import { requireTeacher } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import { TopicWorkspace } from "@/components/teacher/TopicWorkspace"

interface Props {
  params: Promise<{ topicId: string }>
}

export default async function TopicDetailPage({ params }: Props) {
  const user = await requireTeacher()
  const { topicId } = await params

  // 1. Fetch Topic with Chapter, Subject, Grade info
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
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
      curriculumTransactions: true,
      rememberingRecreatings: true,
      guidedPractices: true,
      evaluations: {
        include: {
          evaluationMarks: true,
        },
      },
      remedialActions: true,
      completionRequests: {
        orderBy: { requestedAt: "desc" },
        include: {
          completionApprovals: {
            orderBy: { approvedAt: "desc" },
            include: { coordinator: true },
            take: 1,
          },
        },
      },
    },
  })

  if (!topic) {
    redirect("/teacher/subjects")
  }

  const gradeId = topic.chapter.subject.gradeId
  const subjectId = topic.chapter.subject.id

  // 2. Server-side Assignment Validation
  if (user.role !== "ADMIN") {
    const assignment = await prisma.teacherAssignment.findFirst({
      where: {
        teacherId: user.id,
        gradeId,
        subjectId,
      },
    })

    if (!assignment) {
      redirect("/teacher/subjects?error=UnauthorizedTopicAccess")
    }
  }

  // 3. Fetch Students belonging to this Grade
  const studentRecords = await prisma.student.findMany({
    where: { gradeId },
    include: { user: true },
    orderBy: { rollNumber: "asc" },
  })

  const students = studentRecords.map((s) => ({
    id: s.id,
    name: s.user?.name || `Student (${s.rollNumber})`,
    rollNumber: s.rollNumber || "N/A",
  }))

  // 4. Transform Initial States
  const curriculumDone: Record<string, boolean> = {}
  topic.curriculumTransactions.forEach((t) => {
    curriculumDone[t.studentId] = t.status === "TRANSACTED"
  })

  const rememberingDone: Record<string, boolean> = {}
  topic.rememberingRecreatings.forEach((r) => {
    rememberingDone[r.studentId] = r.status === "COMPLETED"
  })

  const guidedDone: Record<string, boolean> = {}
  topic.guidedPractices.forEach((g) => {
    guidedDone[g.studentId] = g.status === "COMPLETED"
  })

  const evaluations = topic.evaluations.map((ev) => {
    const marks: Record<string, { attendance: "PRESENT" | "ABSENT"; marksObtained: number; remarks?: string | null }> = {}
    ev.evaluationMarks.forEach((m) => {
      marks[m.studentId] = {
        attendance: (m.attendance as "PRESENT" | "ABSENT") || "PRESENT",
        marksObtained: m.marksObtained,
        remarks: m.remarks,
      }
    })

    return {
      id: ev.id,
      title: ev.title,
      maxMarks: ev.maxMarks,
      marks,
    }
  })

  const remedials: Record<string, { required: boolean; actionPlan: string }> = {}
  topic.remedialActions.forEach((rem) => {
    remedials[rem.studentId] = {
      required: rem.required,
      actionPlan: rem.actionPlan,
    }
  })

  const latestReq = topic.completionRequests[0]
  const latestApproval = latestReq?.completionApprovals[0]

  const approvalStatus = latestReq?.status || "NOT_SUBMITTED"
  const rejectionReason = latestReq?.rejectionReason || latestApproval?.remarks

  const rejectedAt =
    latestReq?.status === "REJECTED" && latestReq?.updatedAt
      ? new Date(latestReq.updatedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
      : null

  const approvalDate =
    latestReq?.status === "APPROVED" && (latestApproval?.approvedAt || latestReq?.updatedAt)
      ? new Date(latestApproval?.approvedAt || latestReq.updatedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
      : null

  const coordinatorName = latestApproval?.coordinator?.name || null

  return (
    <AppShell user={user}>
      <TopicWorkspace
        topic={{
          id: topic.id,
          title: topic.title,
          code: topic.code,
          chapterTitle: topic.chapter.title,
          subjectName: topic.chapter.subject.name,
          gradeName: topic.chapter.subject.grade.name,
        }}
        students={students}
        initialState={{
          curriculumDone,
          rememberingDone,
          guidedDone,
          evaluations,
          remedials,
          approvalStatus,
          rejectionReason,
          rejectedAt,
          approvalDate,
          coordinatorName,
        }}
      />
    </AppShell>
  )
}
