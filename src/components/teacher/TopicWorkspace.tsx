"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import {
  bulkUpdateCurriculumTransaction,
  bulkUpdateRememberingRecreating,
  bulkUpdateGuidedPractice,
  saveEvaluationAndMarks,
  saveRemedialAction,
  submitCompletionRequest,
} from "@/actions/teacher-actions"

interface StudentItem {
  id: string
  name: string
  rollNumber: string
}

interface Props {
  topic: {
    id: string
    title: string
    code?: string | null
    chapterTitle: string
    subjectName: string
    gradeName: string
  }
  students: StudentItem[]
  initialState: {
    curriculumDone: Record<string, boolean>
    rememberingDone: Record<string, boolean>
    guidedDone: Record<string, boolean>
    evaluations: Array<{
      id: string
      title: string
      maxMarks: number
      marks: Record<string, { attendance: "PRESENT" | "ABSENT"; marksObtained: number; remarks?: string | null }>
    }>
    remedials: Record<string, { required: boolean; actionPlan: string }>
    approvalStatus: string
    rejectionReason?: string | null
    rejectedAt?: string | null
    approvalDate?: string | null
    coordinatorName?: string | null
  }
}

export function TopicWorkspace({ topic, students, initialState }: Props) {
  const [isPending, startTransition] = useTransition()
  const [saveStatus, setSaveStatus] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<"curriculum" | "remembering" | "guided" | "evaluation" | "remedial">("curriculum")

  // State for learning elements
  const [curriculum, setCurriculum] = useState<Record<string, boolean>>(initialState.curriculumDone)
  const [remembering, setRemembering] = useState<Record<string, boolean>>(initialState.rememberingDone)
  const [workType, setWorkType] = useState("ASSIGNMENT")
  const [guided, setGuided] = useState<Record<string, boolean>>(initialState.guidedDone)

  // Evaluation Form State
  const [evalTitle, setEvalTitle] = useState("Topic Unit Test")
  const [evalType, setEvalType] = useState("UNIT_TEST")
  const [maxMarks, setMaxMarks] = useState(100)
  const [evalDate, setEvalDate] = useState(new Date().toISOString().split("T")[0])
  const [evalMarks, setEvalMarks] = useState<
    Record<string, { attendance: "PRESENT" | "ABSENT"; marksObtained: number; remarks: string }>
  >(() => {
    const existing = initialState.evaluations[0]?.marks
    const map: Record<string, { attendance: "PRESENT" | "ABSENT"; marksObtained: number; remarks: string }> = {}
    students.forEach((s) => {
      map[s.id] = {
        attendance: existing?.[s.id]?.attendance || "PRESENT",
        marksObtained: existing?.[s.id]?.marksObtained || 85,
        remarks: existing?.[s.id]?.remarks || "",
      }
    })
    return map
  })

  // Remedial State
  const [remedials, setRemedials] = useState<
    Record<string, { required: boolean; actionPlan: string }>
  >(() => {
    const map: Record<string, { required: boolean; actionPlan: string }> = {}
    students.forEach((s) => {
      map[s.id] = {
        required: initialState.remedials[s.id]?.required || false,
        actionPlan: initialState.remedials[s.id]?.actionPlan || "Revise key formulas and complete practice worksheet.",
      }
    })
    return map
  })

  // Approval Status State
  const [approvalStatus, setApprovalStatus] = useState<string>(initialState.approvalStatus)

  // Helpers for Mark All
  const handleMarkAllCurriculum = (mark: boolean) => {
    const newMap: Record<string, boolean> = {}
    students.forEach((s) => {
      newMap[s.id] = mark
    })
    setCurriculum(newMap)

    startTransition(async () => {
      setSaveStatus("Saving bulk curriculum transaction...")
      const studentIds = Object.keys(newMap).filter((id) => newMap[id])
      const res = await bulkUpdateCurriculumTransaction(topic.id, studentIds, true)
      setSaveStatus(`Saved at ${res.timestamp}`)
    })
  }

  const handleToggleCurriculumStudent = (studentId: string) => {
    const nextVal = !curriculum[studentId]
    const newMap = { ...curriculum, [studentId]: nextVal }
    setCurriculum(newMap)

    startTransition(async () => {
      setSaveStatus("Saving changes...")
      const studentIds = Object.keys(newMap).filter((id) => newMap[id])
      const res = await bulkUpdateCurriculumTransaction(topic.id, studentIds, true)
      setSaveStatus(`Saved at ${res.timestamp}`)
    })
  }

  const handleMarkAllRemembering = (mark: boolean) => {
    const newMap: Record<string, boolean> = {}
    students.forEach((s) => {
      newMap[s.id] = mark
    })
    setRemembering(newMap)

    startTransition(async () => {
      setSaveStatus("Saving bulk work completion...")
      const studentIds = Object.keys(newMap).filter((id) => newMap[id])
      const res = await bulkUpdateRememberingRecreating(topic.id, studentIds, workType, true)
      setSaveStatus(`Saved at ${res.timestamp}`)
    })
  }

  const handleToggleRememberingStudent = (studentId: string) => {
    const nextVal = !remembering[studentId]
    const newMap = { ...remembering, [studentId]: nextVal }
    setRemembering(newMap)

    startTransition(async () => {
      setSaveStatus("Saving changes...")
      const studentIds = Object.keys(newMap).filter((id) => newMap[id])
      const res = await bulkUpdateRememberingRecreating(topic.id, studentIds, workType, true)
      setSaveStatus(`Saved at ${res.timestamp}`)
    })
  }

  const handleMarkAllGuided = (mark: boolean) => {
    const newMap: Record<string, boolean> = {}
    students.forEach((s) => {
      newMap[s.id] = mark
    })
    setGuided(newMap)

    startTransition(async () => {
      setSaveStatus("Saving bulk guided practice...")
      const studentIds = Object.keys(newMap).filter((id) => newMap[id])
      const res = await bulkUpdateGuidedPractice(topic.id, studentIds, true)
      setSaveStatus(`Saved at ${res.timestamp}`)
    })
  }

  const handleToggleGuidedStudent = (studentId: string) => {
    const nextVal = !guided[studentId]
    const newMap = { ...guided, [studentId]: nextVal }
    setGuided(newMap)

    startTransition(async () => {
      setSaveStatus("Saving changes...")
      const studentIds = Object.keys(newMap).filter((id) => newMap[id])
      const res = await bulkUpdateGuidedPractice(topic.id, studentIds, true)
      setSaveStatus(`Saved at ${res.timestamp}`)
    })
  }

  const handleSaveEvaluation = () => {
    startTransition(async () => {
      setSaveStatus("Saving evaluation & student marks...")
      const marksData = students.map((s) => ({
        studentId: s.id,
        attendance: evalMarks[s.id]?.attendance || "PRESENT",
        marksObtained: Number(evalMarks[s.id]?.marksObtained) || 0,
        remarks: evalMarks[s.id]?.remarks || "",
      }))

      const res = await saveEvaluationAndMarks(
        topic.id,
        evalTitle,
        evalType,
        Number(maxMarks),
        evalDate,
        marksData
      )
      setSaveStatus(`Saved at ${res.timestamp}`)
    })
  }

  const handleSaveRemedial = (studentId: string, required: boolean, actionPlan: string) => {
    setRemedials((prev) => ({ ...prev, [studentId]: { required, actionPlan } }))
    startTransition(async () => {
      setSaveStatus("Saving remedial action...")
      const res = await saveRemedialAction(topic.id, studentId, required, actionPlan)
      setSaveStatus(`Saved at ${res.timestamp}`)
    })
  }

  // Completion Checklist Conditions
  const isCurriculumDone = Object.values(curriculum).some(Boolean)
  const isRememberingDone = Object.values(remembering).some(Boolean)
  const isGuidedDone = Object.values(guided).some(Boolean)
  const isEvaluationDone = initialState.evaluations.length > 0 || saveStatus?.includes("Saved")
  const isRemedialDone = true // Checked by default or optional per topic

  const isAllElementsComplete =
    isCurriculumDone && isRememberingDone && isGuidedDone && isEvaluationDone && isRemedialDone

  const handleRequestApproval = () => {
    startTransition(async () => {
      setSaveStatus("Submitting completion request to coordinator...")
      const res = await submitCompletionRequest(topic.id, "All 5 learning elements completed for topic.")
      if (res.success) {
        setApprovalStatus("PENDING")
        setSaveStatus("Request submitted successfully!")
      }
    })
  }

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            {topic.gradeName} / {topic.subjectName} / {topic.chapterTitle}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {topic.title}
          </h1>
        </div>

        {/* Live Autosave Status Indicator */}
        <div className="flex items-center space-x-3 text-xs">
          {saveStatus && (
            <span className="rounded bg-slate-100 px-2.5 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300 font-medium">
              {isPending ? "⏳ Saving..." : saveStatus}
            </span>
          )}

          {/* Workflow Status Badge */}
          {approvalStatus === "APPROVED" && (
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              ✓ APPROVED / COMPLETED
            </span>
          )}

          {approvalStatus === "PENDING" && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              ⏳ PENDING APPROVAL
            </span>
          )}

          {approvalStatus === "REJECTED" && (
            <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-extrabold text-red-800 dark:bg-red-950 dark:text-red-300">
              ❌ REJECTED / NEEDS CORRECTION
            </span>
          )}
        </div>
      </div>

      {/* Prominent Coordinator Rejection Feedback Banner */}
      {approvalStatus === "REJECTED" && initialState.rejectionReason && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 shadow-sm dark:border-red-900 dark:bg-red-950/50 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2 font-bold text-red-800 dark:text-red-300 text-sm">
              <span>❌ REJECTED BY COORDINATOR</span>
              {initialState.coordinatorName && (
                <span className="font-normal text-xs text-red-600 dark:text-red-400">
                  ({initialState.coordinatorName})
                </span>
              )}
            </div>
            {initialState.rejectedAt && (
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                {initialState.rejectedAt}
              </span>
            )}
          </div>

          <div className="text-xs text-red-800 dark:text-red-200 font-medium">
            <strong className="block mb-1 uppercase tracking-wider text-[11px] text-red-900 dark:text-red-100 font-bold">
              Coordinator Feedback:
            </strong>
            &quot;{initialState.rejectionReason}&quot;
          </div>

          <div className="text-[11px] text-red-600 dark:text-red-400 pt-1.5 border-t border-red-200/80 dark:border-red-900/80">
            💡 This topic is back with you for correction. Please update the required learning element(s) below and click &quot;REQUEST COMPLETION APPROVAL&quot; when ready.
          </div>
        </div>
      )}

      {/* Approved Topic Banner */}
      {approvalStatus === "APPROVED" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/50 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
          <div>
            <span className="font-bold text-sm block">✓ TOPIC SYLLABUS COMPLETED & APPROVED</span>
            <span>
              {initialState.coordinatorName ? `Approved by ${initialState.coordinatorName}` : "Approved by Academic Coordinator"}{" "}
              {initialState.approvalDate && `on ${initialState.approvalDate}`}
            </span>
          </div>
        </div>
      )}

      {/* Segmented Learning Elements Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 space-x-2">
        <button
          onClick={() => setActiveTab("curriculum")}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "curriculum"
              ? "border-blue-600 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          1. Curriculum Transaction
        </button>

        <button
          onClick={() => setActiveTab("remembering")}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "remembering"
              ? "border-blue-600 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          2. Remembering & Recreating
        </button>

        <button
          onClick={() => setActiveTab("guided")}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "guided"
              ? "border-blue-600 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          3. Guided Practice
        </button>

        <button
          onClick={() => setActiveTab("evaluation")}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "evaluation"
              ? "border-blue-600 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          4. Evaluation & Marks
        </button>

        <button
          onClick={() => setActiveTab("remedial")}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "remedial"
              ? "border-blue-600 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          5. Remedial Action
        </button>
      </div>

      {/* Tab 1: Curriculum Transaction */}
      {activeTab === "curriculum" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Curriculum Transaction (Topic Attendance)</h2>
              <p className="text-xs text-slate-500">Record classroom delivery and student attendance for this topic.</p>
            </div>
            <div className="flex space-x-2">
              <Button size="sm" onClick={() => handleMarkAllCurriculum(true)}>
                MARK ALL
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleMarkAllCurriculum(false)}>
                CLEAR ALL
              </Button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {students.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    id={`curr-${s.id}`}
                    checked={!!curriculum[s.id]}
                    onChange={() => handleToggleCurriculumStudent(s.id)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor={`curr-${s.id}`} className="cursor-pointer font-medium">
                    {s.name} <span className="text-xs text-slate-400">({s.rollNumber})</span>
                  </label>
                </div>
                <span className="text-xs text-slate-400 font-mono">
                  {curriculum[s.id] ? "✓ TRANSACTED" : "PLANNED"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Remembering & Recreating */}
      {activeTab === "remembering" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold">Remembering & Recreating (Student Work)</h2>
              <p className="text-xs text-slate-500">Track assignment, classwork, or worksheet completion.</p>
            </div>

            <div className="flex items-center space-x-3">
              <select
                value={workType}
                onChange={(e) => setWorkType(e.target.value)}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="ASSIGNMENT">Assignment</option>
                <option value="CLASSWORK">Classwork</option>
                <option value="WORKSHEET">Worksheet</option>
                <option value="NOTES">Class Notes</option>
              </select>

              <Button size="sm" onClick={() => handleMarkAllRemembering(true)}>
                MARK ALL
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleMarkAllRemembering(false)}>
                CLEAR ALL
              </Button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {students.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    id={`rem-${s.id}`}
                    checked={!!remembering[s.id]}
                    onChange={() => handleToggleRememberingStudent(s.id)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor={`rem-${s.id}`} className="cursor-pointer font-medium">
                    {s.name} <span className="text-xs text-slate-400">({s.rollNumber})</span>
                  </label>
                </div>
                <span className="text-xs text-slate-400 font-mono">
                  {remembering[s.id] ? `✓ ${workType} COMPLETED` : "PENDING"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Guided Practice */}
      {activeTab === "guided" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Guided Practice (Teacher Q&A Participation)</h2>
              <p className="text-xs text-slate-500">Record guided problem solving participation.</p>
            </div>

            <div className="flex space-x-2">
              <Button size="sm" onClick={() => handleMarkAllGuided(true)}>
                MARK ALL
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleMarkAllGuided(false)}>
                CLEAR ALL
              </Button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {students.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    id={`gp-${s.id}`}
                    checked={!!guided[s.id]}
                    onChange={() => handleToggleGuidedStudent(s.id)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor={`gp-${s.id}`} className="cursor-pointer font-medium">
                    {s.name} <span className="text-xs text-slate-400">({s.rollNumber})</span>
                  </label>
                </div>
                <span className="text-xs text-slate-400 font-mono">
                  {guided[s.id] ? "✓ COMPLETED" : "NOT STARTED"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Evaluation & Student Marks */}
      {activeTab === "evaluation" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-6">
          <div>
            <h2 className="text-base font-bold">Evaluation & Assessment Marks</h2>
            <p className="text-xs text-slate-500">Create tests and input student marks with auto-calculated percentages.</p>
          </div>

          {/* Evaluation Form Header */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <label className="font-semibold block mb-1">Evaluation Title</label>
              <input
                type="text"
                value={evalTitle}
                onChange={(e) => setEvalTitle(e.target.value)}
                className="w-full rounded border border-slate-300 p-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Type</label>
              <select
                value={evalType}
                onChange={(e) => setEvalType(e.target.value)}
                className="w-full rounded border border-slate-300 p-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="UNIT_TEST">Unit Test</option>
                <option value="QUIZ">Quiz</option>
                <option value="FORMATIVE">Formative Assessment</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Max Marks</label>
              <input
                type="number"
                value={maxMarks}
                onChange={(e) => setMaxMarks(Number(e.target.value))}
                className="w-full rounded border border-slate-300 p-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Test Date</label>
              <input
                type="date"
                value={evalDate}
                onChange={(e) => setEvalDate(e.target.value)}
                className="w-full rounded border border-slate-300 p-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Student Marks Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase">
                <tr>
                  <th className="p-3">Student Name</th>
                  <th className="p-3">Attendance</th>
                  <th className="p-3">Obtained Marks</th>
                  <th className="p-3">Auto Percentage</th>
                  <th className="p-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {students.map((s) => {
                  const data = evalMarks[s.id] || { attendance: "PRESENT", marksObtained: 0, remarks: "" }
                  const percentage =
                    data.attendance === "PRESENT" && maxMarks > 0
                      ? Math.round((data.marksObtained / maxMarks) * 100 * 10) / 10
                      : 0

                  return (
                    <tr key={s.id}>
                      <td className="p-3 font-medium text-slate-900 dark:text-slate-100">{s.name}</td>
                      <td className="p-3">
                        <select
                          value={data.attendance}
                          onChange={(e) =>
                            setEvalMarks((prev) => ({
                              ...prev,
                              [s.id]: { ...data, attendance: e.target.value as "PRESENT" | "ABSENT" },
                            }))
                          }
                          className="rounded border border-slate-300 p-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                        >
                          <option value="PRESENT">Present</option>
                          <option value="ABSENT">Absent</option>
                        </select>
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          disabled={data.attendance === "ABSENT"}
                          value={data.attendance === "ABSENT" ? 0 : data.marksObtained}
                          onChange={(e) =>
                            setEvalMarks((prev) => ({
                              ...prev,
                              [s.id]: { ...data, marksObtained: Number(e.target.value) },
                            }))
                          }
                          className="w-20 rounded border border-slate-300 p-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                        />
                      </td>
                      <td className="p-3 font-bold text-blue-600 dark:text-blue-400">
                        {data.attendance === "ABSENT" ? "0%" : `${percentage}%`}
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          value={data.remarks}
                          onChange={(e) =>
                            setEvalMarks((prev) => ({
                              ...prev,
                              [s.id]: { ...data, remarks: e.target.value },
                            }))
                          }
                          placeholder="Optional feedback"
                          className="w-full rounded border border-slate-300 p-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="pt-2 flex justify-end">
            <Button size="sm" onClick={handleSaveEvaluation}>
              Save Evaluation & Marks
            </Button>
          </div>
        </div>
      )}

      {/* Tab 5: Remedial Action */}
      {activeTab === "remedial" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div>
            <h2 className="text-base font-bold">Remedial Action Tracking</h2>
            <p className="text-xs text-slate-500">Record targeted remedial action plans for students needing extra support.</p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {students.map((s) => {
              const rem = remedials[s.id] || { required: false, actionPlan: "" }

              return (
                <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="font-medium text-slate-900 dark:text-slate-100 min-w-[150px]">
                    {s.name}
                  </div>

                  <div className="flex items-center space-x-3">
                    <span className="text-slate-500">Remedial Required?</span>
                    <button
                      type="button"
                      onClick={() => handleSaveRemedial(s.id, !rem.required, rem.actionPlan)}
                      className={`px-3 py-1 rounded text-xs font-bold transition-colors ${
                        rem.required
                          ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {rem.required ? "YES" : "NO"}
                    </button>
                  </div>

                  {rem.required && (
                    <div className="flex-1 flex items-center space-x-2 min-w-[250px]">
                      <input
                        type="text"
                        value={rem.actionPlan}
                        onChange={(e) =>
                          setRemedials((prev) => ({
                            ...prev,
                            [s.id]: { ...rem, actionPlan: e.target.value },
                          }))
                        }
                        placeholder="Action plan (e.g. Revise vectors sheet)"
                        className="w-full rounded border border-slate-300 p-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleSaveRemedial(s.id, true, rem.actionPlan)}
                      >
                        Update
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Bottom Checklist & Request Completion Approval Workflow */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
          Topic Completion Checklist
        </h3>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs font-medium">
          <div className={`p-3 rounded border ${isCurriculumDone ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300" : "bg-slate-50 border-slate-200 text-slate-400"}`}>
            {isCurriculumDone ? "✓" : "○"} Curriculum Transaction
          </div>
          <div className={`p-3 rounded border ${isRememberingDone ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300" : "bg-slate-50 border-slate-200 text-slate-400"}`}>
            {isRememberingDone ? "✓" : "○"} Remembering & Recreating
          </div>
          <div className={`p-3 rounded border ${isGuidedDone ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300" : "bg-slate-50 border-slate-200 text-slate-400"}`}>
            {isGuidedDone ? "✓" : "○"} Guided Practice
          </div>
          <div className={`p-3 rounded border ${isEvaluationDone ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300" : "bg-slate-50 border-slate-200 text-slate-400"}`}>
            {isEvaluationDone ? "✓" : "○"} Evaluation & Marks
          </div>
          <div className={`p-3 rounded border ${isRemedialDone ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300" : "bg-slate-50 border-slate-200 text-slate-400"}`}>
            {isRemedialDone ? "✓" : "○"} Remedial Action
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800">
          <div className="text-xs text-slate-500">
            {approvalStatus === "APPROVED"
              ? "Topic syllabus is approved and marked complete."
              : approvalStatus === "PENDING"
              ? "Completion request is under review by coordinator."
              : approvalStatus === "REJECTED"
              ? "Correct required elements above and click below to resubmit."
              : isAllElementsComplete
              ? "All 5 learning elements complete. Ready to request coordinator approval."
              : "Complete required elements above to enable approval request."}
          </div>

          <Button
            disabled={!isAllElementsComplete || approvalStatus === "PENDING" || approvalStatus === "APPROVED" || isPending}
            onClick={handleRequestApproval}
            className={approvalStatus === "REJECTED" ? "bg-red-600 hover:bg-red-700 text-white font-bold" : ""}
          >
            {approvalStatus === "APPROVED"
              ? "✓ TOPIC APPROVED"
              : approvalStatus === "PENDING"
              ? "PENDING APPROVAL"
              : approvalStatus === "REJECTED"
              ? "RESUBMIT FOR APPROVAL"
              : "REQUEST COMPLETION APPROVAL"}
          </Button>
        </div>
      </div>
    </div>
  )
}
