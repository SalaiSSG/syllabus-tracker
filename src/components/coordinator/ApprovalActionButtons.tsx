"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { approveCompletionRequest, rejectCompletionRequest } from "@/actions/coordinator-actions"
import { useRouter } from "next/navigation"

interface Props {
  requestId: string
  initialStatus: string
  initialRejectionReason?: string | null
}

export function ApprovalActionButtons({ requestId, initialStatus, initialRejectionReason }: Props) {
  const [isPending, startTransition] = useTransition()
  const [status, setStatus] = useState(initialStatus)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [rejectionReason, setRejectionReason] = useState(initialRejectionReason || "")
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const handleApprove = () => {
    setError(null)
    startTransition(async () => {
      try {
        const res = await approveCompletionRequest(requestId)
        if (res.success) {
          setStatus("APPROVED")
          router.refresh()
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to approve topic completion."
        setError(msg)
      }
    })
  }

  const handleRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectionReason || rejectionReason.trim().length === 0) {
      setError("Please provide a valid rejection reason.")
      return
    }

    setError(null)
    startTransition(async () => {
      try {
        const res = await rejectCompletionRequest(requestId, rejectionReason)
        if (res.success) {
          setStatus("REJECTED")
          setShowRejectModal(false)
          router.refresh()
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to reject topic completion."
        setError(msg)
      }
    })
  }

  if (status === "APPROVED") {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center dark:border-emerald-900 dark:bg-emerald-950/50">
        <span className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
          ✓ TOPIC COMPLETION APPROVED
        </span>
      </div>
    )
  }

  if (status === "REJECTED") {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-1 text-center dark:border-red-900 dark:bg-red-950/50">
        <span className="text-sm font-bold text-red-800 dark:text-red-300">
          ✖ TOPIC COMPLETION REJECTED
        </span>
        {rejectionReason && (
          <div className="text-xs text-red-600 dark:text-red-400">
            Feedback sent to teacher: &quot;{rejectionReason}&quot;
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button
          type="button"
          variant="destructive"
          disabled={isPending}
          onClick={() => setShowRejectModal(true)}
        >
          REJECT COMPLETION
        </Button>

        <Button
          type="button"
          disabled={isPending}
          onClick={handleApprove}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
        >
          {isPending ? "Processing..." : "APPROVE COMPLETION"}
        </Button>
      </div>

      {/* Mandatory Rejection Reason Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Reject Topic Completion
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Please provide a clear rejection reason. This feedback will be displayed to the teacher for correction.
              </p>
            </div>

            <form onSubmit={handleRejectSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Rejection Reason / Feedback *
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Evaluation marks for 3 students are missing."
                  className="w-full rounded border border-slate-300 p-2 text-xs text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowRejectModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" size="sm" disabled={isPending}>
                  {isPending ? "Submitting..." : "Confirm Rejection"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
