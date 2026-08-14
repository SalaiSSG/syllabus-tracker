import { requireTeacher } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"
import Link from "next/link"

export default async function MySubjectsPage() {
  const user = await requireTeacher()

  const assignments = await prisma.teacherAssignment.findMany({
    where: { teacherId: user.id },
    include: {
      grade: true,
      subject: {
        include: {
          chapters: {
            include: {
              topics: {
                include: {
                  completionRequests: true,
                },
              },
            },
          },
        },
      },
    },
  })

  const subjectList = assignments.map((a) => {
    let totalTopics = 0
    let completedTopics = 0

    a.subject.chapters.forEach((ch) => {
      ch.topics.forEach((top) => {
        totalTopics++
        if (top.completionRequests.some((r) => r.status === "APPROVED")) {
          completedTopics++
        }
      })
    })

    const percentage =
      totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0

    return {
      id: a.subject.id,
      subjectName: a.subject.name,
      code: a.subject.code,
      gradeName: a.grade.name,
      percentage,
      totalTopics,
      completedTopics,
    }
  })

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Assigned Subjects</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Select a subject to view chapters, topics, and manage learning progress.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {subjectList.map((sub) => (
            <Link
              key={sub.id}
              href={`/teacher/subjects/${sub.id}`}
              className="group block rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-blue-500 hover:shadow-md transition-all dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {sub.gradeName}
                </span>
                <span className="text-xs text-slate-400">{sub.code}</span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400 transition-colors">
                {sub.subjectName}
              </h2>

              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Progress</span>
                  <span className="font-bold text-blue-600 dark:text-blue-400">
                    {sub.percentage}% Complete
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${sub.percentage}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-400 text-right">
                  {sub.completedTopics} of {sub.totalTopics} topics approved
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  )
}
