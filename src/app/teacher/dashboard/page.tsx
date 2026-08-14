import { requireTeacher } from "@/lib/auth-helpers"
import { AppShell } from "@/components/layout/AppShell"
import { prisma } from "@/lib/prisma"
import Link from "next/link"

export default async function TeacherDashboard() {
  const user = await requireTeacher()

  // Fetch teacher's active assignments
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
                  evaluations: {
                    include: {
                      evaluationMarks: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
      academicYear: true,
    },
  })

  // Calculate stats per assigned Grade + Subject
  const subjectStats = assignments.map((a) => {
    const chapters = a.subject.chapters
    const totalChapters = chapters.length
    let totalTopics = 0
    let completedTopics = 0

    let sumTopicEvalPercentages = 0
    let countTopicEvals = 0

    let sumChapterEvalPercentages = 0
    let countChapterEvals = 0

    chapters.forEach((chapter) => {
      let chapterSumEval = 0
      let chapterCountEval = 0

      chapter.topics.forEach((topic) => {
        totalTopics++

        const latestReq = topic.completionRequests[0]
        const isApproved = latestReq?.status === "APPROVED"
        if (isApproved) {
          completedTopics++
        }

        // Calculate average evaluation mark percentage for topic
        topic.evaluations.forEach((evalObj) => {
          const marks = evalObj.evaluationMarks
          if (marks.length > 0) {
            const topicAvg =
              marks.reduce((acc, m) => acc + m.percentage, 0) / marks.length
            sumTopicEvalPercentages += topicAvg
            countTopicEvals++

            chapterSumEval += topicAvg
            chapterCountEval++
          }
        })
      })

      if (chapterCountEval > 0) {
        sumChapterEvalPercentages += chapterSumEval / chapterCountEval
        countChapterEvals++
      }
    })

    const completionPercentage =
      totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0

    const avgTopicEval =
      countTopicEvals > 0 ? Math.round(sumTopicEvalPercentages / countTopicEvals) : 0

    const avgChapterEval =
      countChapterEvals > 0 ? Math.round(sumChapterEvalPercentages / countChapterEvals) : 0

    return {
      id: a.id,
      subjectId: a.subject.id,
      gradeName: a.grade.name,
      subjectName: a.subject.name,
      academicYear: a.academicYear.name,
      totalChapters,
      totalTopics,
      completedTopics,
      completionPercentage,
      avgTopicEval,
      avgChapterEval,
    }
  })

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Teacher Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Assigned Subjects and Live Syllabus Progress Metrics
          </p>
        </div>

        {subjectStats.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm text-slate-500">No active Grade + Subject assignments found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {subjectStats.map((stat) => (
              <div
                key={stat.id}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                      {stat.gradeName}
                    </span>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                      {stat.subjectName}
                    </h2>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    AY {stat.academicYear}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-600 dark:text-slate-400">Syllabus Completion</span>
                    <span className="text-blue-600 dark:text-blue-400 font-bold">
                      {stat.completionPercentage}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all duration-500"
                      style={{ width: `${stat.completionPercentage}%` }}
                    />
                  </div>
                </div>

                {/* Metrics Breakdown Grid */}
                <div className="grid grid-cols-2 gap-3 pt-2 text-xs border-t border-slate-100 dark:border-slate-800">
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950">
                    <div className="text-slate-500">Chapters</div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {stat.totalChapters}
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950">
                    <div className="text-slate-500">Topics (Completed / Total)</div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {stat.completedTopics} / {stat.totalTopics}
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950">
                    <div className="text-slate-500">Avg Topic Eval</div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {stat.avgTopicEval > 0 ? `${stat.avgTopicEval}%` : "N/A"}
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950">
                    <div className="text-slate-500">Avg Chapter Eval</div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {stat.avgChapterEval > 0 ? `${stat.avgChapterEval}%` : "N/A"}
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <Link
                    href={`/teacher/subjects/${stat.subjectId}`}
                    className="block w-full text-center rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
                  >
                    View Subject & Syllabus Topics →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  )
}
