import { NextResponse } from "next/server"
import { auth } from "@/auth"

export default auth((req) => {
  const { nextUrl } = req
  const isLoggedIn = !!req.auth
  const role = req.auth?.user?.role

  const pathname = nextUrl.pathname

  // Protected route prefixes
  const isTeacherRoute = pathname.startsWith("/teacher")
  const isCoordinatorRoute = pathname.startsWith("/coordinator")
  const isPrincipalRoute = pathname.startsWith("/principal")
  const isAdminRoute = pathname.startsWith("/admin")
  const isProtectedRoute = isTeacherRoute || isCoordinatorRoute || isPrincipalRoute || isAdminRoute

  const isLoginPage = pathname === "/login"

  // 1. Unauthenticated user trying to access protected route -> redirect to /login
  if (isProtectedRoute && !isLoggedIn) {
    const loginUrl = new URL("/login", nextUrl)
    loginUrl.searchParams.set("callbackUrl", pathname)
    return NextResponse.redirect(loginUrl)
  }

  // 2. Authenticated user on /login -> redirect to default role dashboard
  if (isLoginPage && isLoggedIn) {
    return NextResponse.redirect(new URL(getDashboardForRole(role), nextUrl))
  }

  // 3. Cross-role server-side path protection
  if (isLoggedIn && role) {
    if (isTeacherRoute && role !== "TEACHER" && role !== "ADMIN") {
      return NextResponse.redirect(new URL(getDashboardForRole(role), nextUrl))
    }
    if (isCoordinatorRoute && role !== "COORDINATOR" && role !== "ADMIN") {
      return NextResponse.redirect(new URL(getDashboardForRole(role), nextUrl))
    }
    if (isPrincipalRoute && role !== "PRINCIPAL" && role !== "ADMIN") {
      return NextResponse.redirect(new URL(getDashboardForRole(role), nextUrl))
    }
    if (isAdminRoute && role !== "ADMIN") {
      return NextResponse.redirect(new URL(getDashboardForRole(role), nextUrl))
    }
  }

  return NextResponse.next()
})

function getDashboardForRole(role?: string): string {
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

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}
