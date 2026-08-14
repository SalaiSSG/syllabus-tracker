"use server"

import { requireTeacher } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"

/**
 * Validates that the active teacher is assigned to the Grade + Subject containing this Topic.
 */
async function verifyTeacherAccessToTopic(teacherId: string, topicId: string, role: string) {
  if (role === "ADMIN") return true

  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    include: {
      chapter: {
        include: {
          subject: true,
        },
      },
    },
  })

  if (!topic) {
    throw new Error("Topic not found.")
  }

  const assignment = await prisma.teacherAssignment.findFirst({
    where: {
      teacherId,
      gradeId: topic.chapter.subject.gradeId,
      subjectId: topic.chapter.subject.id,
      academicYear: { isCurrent: true },
    },
  })

  if (!assignment) {
    throw new Error("Unauthorized: Teacher is not assigned to this Grade & Subject.")
  }

  return topic
}

/**
 * 1. Bulk Update Curriculum Transaction (Attendance / Delivery) using composite unique key [topicId, studentId]
 */
export async function bulkUpdateCurriculumTransaction(
  topicId: string,
  studentIds: string[],
  isCompleted: boolean
) {
  const user = await requireTeacher()
  await verifyTeacherAccessToTopic(user.id, topicId, user.role)

  if (isCompleted) {
    await Promise.all(
      studentIds.map((studentId) =>
        prisma.curriculumTransaction.upsert({
          where: {
            topicId_studentId: {
              topicId,
              studentId,
            },
          },
          create: {
            topicId,
            studentId,
            status: "TRANSACTED",
            timingStatus: "ON_TIME",
            transactedAt: new Date(),
          },
          update: {
            status: "TRANSACTED",
            timingStatus: "ON_TIME",
            transactedAt: new Date(),
          },
        })
      )
    )
  } else {
    await prisma.curriculumTransaction.deleteMany({
      where: {
        topicId,
        studentId: { in: studentIds },
      },
    })
  }

  revalidatePath(`/teacher/topics/${topicId}`)
  return { success: true, timestamp: new Date().toLocaleTimeString() }
}

/**
 * 2. Bulk Update Remembering & Recreating (Classwork / Assignment) using composite unique key [topicId, studentId]
 */
export async function bulkUpdateRememberingRecreating(
  topicId: string,
  studentIds: string[],
  type: string,
  isCompleted: boolean
) {
  const user = await requireTeacher()
  await verifyTeacherAccessToTopic(user.id, topicId, user.role)

  if (isCompleted) {
    await Promise.all(
      studentIds.map((studentId) =>
        prisma.rememberingRecreating.upsert({
          where: {
            topicId_studentId: {
              topicId,
              studentId,
            },
          },
          create: {
            topicId,
            studentId,
            type,
            status: "COMPLETED",
            timingStatus: "ON_TIME",
            completedAt: new Date(),
          },
          update: {
            type,
            status: "COMPLETED",
            timingStatus: "ON_TIME",
            completedAt: new Date(),
          },
        })
      )
    )
  } else {
    await prisma.rememberingRecreating.deleteMany({
      where: {
        topicId,
        studentId: { in: studentIds },
      },
    })
  }

  revalidatePath(`/teacher/topics/${topicId}`)
  return { success: true, timestamp: new Date().toLocaleTimeString() }
}

/**
 * 3. Bulk Update Guided Practice using composite unique key [topicId, studentId]
 */
export async function bulkUpdateGuidedPractice(
  topicId: string,
  studentIds: string[],
  isCompleted: boolean
) {
  const user = await requireTeacher()
  await verifyTeacherAccessToTopic(user.id, topicId, user.role)

  if (isCompleted) {
    await Promise.all(
      studentIds.map((studentId) =>
        prisma.guidedPractice.upsert({
          where: {
            topicId_studentId: {
              topicId,
              studentId,
            },
          },
          create: {
            topicId,
            studentId,
            status: "COMPLETED",
            timingStatus: "ON_TIME",
            completedAt: new Date(),
          },
          update: {
            status: "COMPLETED",
            timingStatus: "ON_TIME",
            completedAt: new Date(),
          },
        })
      )
    )
  } else {
    await prisma.guidedPractice.deleteMany({
      where: {
        topicId,
        studentId: { in: studentIds },
      },
    })
  }

  revalidatePath(`/teacher/topics/${topicId}`)
  return { success: true, timestamp: new Date().toLocaleTimeString() }
}

/**
 * 4. Save Evaluation & Student Marks using composite unique key [evaluationId, studentId]
 */
export async function saveEvaluationAndMarks(
  topicId: string,
  title: string,
  type: string,
  maxMarks: number,
  dateStr: string,
  marksData: Array<{
    studentId: string
    attendance: "PRESENT" | "ABSENT"
    marksObtained: number
    remarks?: string
  }>
) {
  const user = await requireTeacher()
  await verifyTeacherAccessToTopic(user.id, topicId, user.role)

  // Find or create Evaluation record for topic
  let evaluation = await prisma.evaluation.findFirst({
    where: { topicId, title },
  })

  if (!evaluation) {
    evaluation = await prisma.evaluation.create({
      data: {
        topicId,
        title,
        type,
        maxMarks,
        date: dateStr ? new Date(dateStr) : new Date(),
        timingStatus: "ON_TIME",
      },
    })
  } else {
    evaluation = await prisma.evaluation.update({
      where: { id: evaluation.id },
      data: {
        type,
        maxMarks,
        date: dateStr ? new Date(dateStr) : new Date(),
      },
    })
  }

  // Bulk upsert EvaluationMarks using composite unique key [evaluationId, studentId]
  await Promise.all(
    marksData.map((item) => {
      const percentage =
        item.attendance === "PRESENT" && maxMarks > 0
          ? Math.round((item.marksObtained / maxMarks) * 100 * 10) / 10
          : 0

      return prisma.evaluationMark.upsert({
        where: {
          evaluationId_studentId: {
            evaluationId: evaluation.id,
            studentId: item.studentId,
          },
        },
        create: {
          evaluationId: evaluation.id,
          studentId: item.studentId,
          attendance: item.attendance,
          marksObtained: item.attendance === "PRESENT" ? item.marksObtained : 0,
          percentage,
          remarks: item.remarks || null,
        },
        update: {
          attendance: item.attendance,
          marksObtained: item.attendance === "PRESENT" ? item.marksObtained : 0,
          percentage,
          remarks: item.remarks || null,
        },
      })
    })
  )

  revalidatePath(`/teacher/topics/${topicId}`)
  return { success: true, timestamp: new Date().toLocaleTimeString() }
}

/**
 * 5. Save Remedial Action using composite unique key [topicId, studentId]
 */
export async function saveRemedialAction(
  topicId: string,
  studentId: string,
  required: boolean,
  actionPlan: string
) {
  const user = await requireTeacher()
  await verifyTeacherAccessToTopic(user.id, topicId, user.role)

  if (!required) {
    await prisma.remedialAction.deleteMany({
      where: { topicId, studentId },
    })
  } else {
    await prisma.remedialAction.upsert({
      where: {
        topicId_studentId: {
          topicId,
          studentId,
        },
      },
      create: {
        topicId,
        studentId,
        required: true,
        actionPlan,
        status: "PENDING",
      },
      update: {
        required: true,
        actionPlan,
        status: "PENDING",
      },
    })
  }

  revalidatePath(`/teacher/topics/${topicId}`)
  return { success: true, timestamp: new Date().toLocaleTimeString() }
}

/**
 * 6. Submit Topic Completion Request to Coordinator
 */
export async function submitCompletionRequest(topicId: string, notes?: string) {
  const user = await requireTeacher()
  await verifyTeacherAccessToTopic(user.id, topicId, user.role)

  const existingPending = await prisma.completionRequest.findFirst({
    where: { topicId, status: "PENDING" },
  })

  if (existingPending) {
    throw new Error("A completion approval request is already pending for this topic.")
  }

  const request = await prisma.completionRequest.create({
    data: {
      topicId,
      teacherId: user.id,
      status: "PENDING",
      notes: notes || "Topic syllabus learning elements completed.",
    },
  })

  await prisma.auditLog.create({
    data: {
      action: "SUBMIT_COMPLETION_REQUEST",
      entity: "CompletionRequest",
      entityId: request.id,
      performedById: user.id,
      schoolId: user.schoolId || null,
      details: `Completion request submitted for Topic ${topicId}`,
    },
  })

  revalidatePath(`/teacher/topics/${topicId}`)
  revalidatePath(`/teacher/dashboard`)
  return { success: true, requestId: request.id }
}
