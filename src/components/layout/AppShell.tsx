"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"

interface UserProfile {
  id: string
  name?: string | null
  email?: string | null
  role: string
}

interface NavItem {
  title: string
  href: string
}

export function AppShell({
  user,
  children,
}: {
  user: UserProfile
  children: React.ReactNode
}) {
  const pathname = usePathname()

  const getNavItemsForRole = (role: string): NavItem[] => {
    switch (role) {
      case "TEACHER":
        return [
          { title: "Dashboard", href: "/teacher/dashboard" },
          { title: "My Subjects", href: "/teacher/subjects" },
        ]
      case "COORDINATOR":
        return [
          { title: "Dashboard", href: "/coordinator/dashboard" },
          { title: "Approval Queue", href: "/coordinator/approvals" },
        ]
      case "PRINCIPAL":
        return [{ title: "Executive Dashboard", href: "/principal/dashboard" }]
      case "ADMIN":
        return [{ title: "Dashboard", href: "/admin/dashboard" }]
      default:
        return [{ title: "Dashboard", href: "/teacher/dashboard" }]
    }
  }

  const navItems = getNavItemsForRole(user.role)

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      {/* Sidebar */}
      <aside className="w-64 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
        <div>
          <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-lg leading-tight">Y3 Syllabus Tracker</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Master Console</p>
            </div>
          </div>

          <nav className="p-4 space-y-1">
            {navItems.map((item) => {
              const isActive = pathname === item.href
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  {item.title}
                </Link>
              )
            })}
          </nav>
        </div>

        {/* User Identity Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center space-x-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
              {user.name ? user.name[0].toUpperCase() : "U"}
            </div>
            <div className="overflow-hidden text-xs">
              <div className="font-semibold truncate">{user.name || "User"}</div>
              <div className="text-slate-500 truncate dark:text-slate-400">{user.email}</div>
            </div>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="w-full rounded border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {/* Topbar */}
        <header className="h-16 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 px-6 flex items-center justify-between">
          <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Current Module: <span className="font-semibold text-slate-900 dark:text-slate-100">Milestone 3</span>
          </div>

          <div className="flex items-center space-x-3">
            <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Role: {user.role}
            </span>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  )
}
