import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

/**
 * Ensures user is authenticated and returns session user data.
 * Redirects to /login if not authenticated.
 */
export async function requireAuth() {
  const session = await auth()
  if (!session || !session.user) {
    redirect("/login")
  }
  return session.user
}

/**
 * Enforces server-side role restriction.
 * Throws an error or redirects if user role is not allowed.
 */
export async function requireRole(allowedRoles: string[]) {
  const user = await requireAuth()
  if (!allowedRoles.includes(user.role)) {
    // Redirect to user's assigned role dashboard
    redirect(getDashboardForRole(user.role))
  }
  return user
}

export async function requireTeacher() {
  return requireRole(["TEACHER", "ADMIN"])
}

export async function requireCoordinator() {
  return requireRole(["COORDINATOR", "ADMIN"])
}

export async function requirePrincipal() {
  return requireRole(["PRINCIPAL", "ADMIN"])
}

export async function requireAdmin() {
  return requireRole(["ADMIN"])
}

/**
 * Checks if the teacher has an active assignment for a given Grade + Subject in the current academic year.
 */
export async function requireTeacherAssignment(gradeId: string, subjectId: string) {
  const user = await requireTeacher()

  // Admin bypasses assignment filter
  if (user.role === "ADMIN") {
    return { user, isAssignmentValid: true }
  }

  const assignment = await prisma.teacherAssignment.findFirst({
    where: {
      teacherId: user.id,
      gradeId,
      subjectId,
      academicYear: { isCurrent: true },
    },
  })

  if (!assignment) {
    redirect("/teacher/dashboard?error=UnauthorizedAssignment")
  }

  return { user, assignment }
}

/**
 * Checks if the coordinator has an active assignment for a given Grade in the current academic year.
 */
export async function requireCoordinatorAssignment(gradeId: string) {
  const user = await requireCoordinator()

  // Admin bypasses assignment filter
  if (user.role === "ADMIN") {
    return { user, isAssignmentValid: true }
  }

  const assignment = await prisma.coordinatorAssignment.findFirst({
    where: {
      coordinatorId: user.id,
      gradeId,
      academicYear: { isCurrent: true },
    },
  })

  if (!assignment) {
    redirect("/coordinator/dashboard?error=UnauthorizedAssignment")
  }

  return { user, assignment }
}

/**
 * Helper to determine default role landing page route.
 */
export function getDashboardForRole(role?: string): string {
  switch (role) {
    case "ADMIN":
      return "/admin/dashboard"
    case "PRINCIPAL":
      return "/principal/dashboard"
    case "COORDINATOR":
      return "/coordinator/dashboard"
    case "TEACHER":
    default:
      return "/teacher/dashboard"
  }
}
