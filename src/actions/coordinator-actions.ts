"use server"

import { requireCoordinator } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"

/**
 * Helper to verify that the active coordinator is assigned to the Grade containing this CompletionRequest.
 */
async function verifyCoordinatorAccessToRequest(coordinatorId: string, requestId: string, role: string) {
  const request = await prisma.completionRequest.findUnique({
    where: { id: requestId },
    include: {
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
      teacher: true,
    },
  })

  if (!request) {
    throw new Error("Completion request not found.")
  }

  if (role === "ADMIN") return request

  const gradeId = request.topic.chapter.subject.gradeId

  const assignment = await prisma.coordinatorAssignment.findFirst({
    where: {
      coordinatorId,
      gradeId,
      academicYear: { isCurrent: true },
    },
  })

  if (!assignment) {
    throw new Error("Unauthorized: Coordinator is not assigned to this Grade.")
  }

  return request
}

/**
 * 1. Approve Topic Completion Request
 */
export async function approveCompletionRequest(requestId: string, remarks?: string) {
  const user = await requireCoordinator()
  const request = await verifyCoordinatorAccessToRequest(user.id, requestId, user.role)

  await prisma.$transaction(async (tx) => {
    // 1. Update CompletionRequest status
    await tx.completionRequest.update({
      where: { id: requestId },
      data: {
        status: "APPROVED",
        rejectionReason: null,
      },
    })

    // 2. Create CompletionApproval record
    await tx.completionApproval.create({
      data: {
        requestId,
        coordinatorId: user.id,
        status: "APPROVED",
        remarks: remarks || "Topic completion approved.",
      },
    })

    // 3. Create AuditLog
    await tx.auditLog.create({
      data: {
        action: "TOPIC_COMPLETION_APPROVED",
        entity: "CompletionRequest",
        entityId: requestId,
        performedById: user.id,
        schoolId: user.schoolId || null,
        details: `Topic '${request.topic.title}' completion approved by ${user.name || user.email}`,
      },
    })
  })

  revalidatePath(`/coordinator/dashboard`)
  revalidatePath(`/coordinator/approvals`)
  revalidatePath(`/coordinator/approvals/${requestId}`)
  revalidatePath(`/coordinator/grades/${request.topic.chapter.subject.gradeId}`)
  revalidatePath(`/coordinator/subjects/${request.topic.chapter.subject.id}`)
  revalidatePath(`/teacher/dashboard`)
  revalidatePath(`/teacher/topics/${request.topicId}`)

  return { success: true, timestamp: new Date().toLocaleTimeString() }
}

/**
 * 2. Reject Topic Completion Request
 */
export async function rejectCompletionRequest(requestId: string, rejectionReason: string) {
  const user = await requireCoordinator()

  if (!rejectionReason || rejectionReason.trim().length === 0) {
    throw new Error("Rejection reason is mandatory.")
  }

  const request = await verifyCoordinatorAccessToRequest(user.id, requestId, user.role)

  await prisma.$transaction(async (tx) => {
    // 1. Update CompletionRequest status & rejection reason
    await tx.completionRequest.update({
      where: { id: requestId },
      data: {
        status: "REJECTED",
        rejectionReason: rejectionReason.trim(),
      },
    })

    // 2. Create CompletionApproval record with rejection details
    await tx.completionApproval.create({
      data: {
        requestId,
        coordinatorId: user.id,
        status: "REJECTED",
        remarks: rejectionReason.trim(),
      },
    })

    // 3. Create AuditLog
    await tx.auditLog.create({
      data: {
        action: "TOPIC_COMPLETION_REJECTED",
        entity: "CompletionRequest",
        entityId: requestId,
        performedById: user.id,
        schoolId: user.schoolId || null,
        details: `Topic '${request.topic.title}' completion rejected by ${user.name || user.email}. Reason: ${rejectionReason}`,
      },
    })
  })

  revalidatePath(`/coordinator/dashboard`)
  revalidatePath(`/coordinator/approvals`)
  revalidatePath(`/coordinator/approvals/${requestId}`)
  revalidatePath(`/coordinator/grades/${request.topic.chapter.subject.gradeId}`)
  revalidatePath(`/coordinator/subjects/${request.topic.chapter.subject.id}`)
  revalidatePath(`/teacher/dashboard`)
  revalidatePath(`/teacher/topics/${request.topicId}`)

  return { success: true, timestamp: new Date().toLocaleTimeString() }
}
