import { requireAdmin } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"

export default async function AdminDashboard() {
  const user = await requireAdmin()

  const userCount = await prisma.user.count()
  const schoolCount = await prisma.school.count()
  const auditCount = await prisma.auditLog.count()

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">System Admin Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Welcome back, {user.name}. System administration, user provisioning, and structural audit control.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 dark:text-slate-400">Registered Accounts</div>
            <div className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">{userCount}</div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 dark:text-slate-400">Managed Schools</div>
            <div className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">{schoolCount}</div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 dark:text-slate-400">Audit Trail Entries</div>
            <div className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">{auditCount}</div>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
