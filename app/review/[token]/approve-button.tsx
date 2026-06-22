'use client'

import { useState, useTransition } from 'react'
import { approveViaToken } from '@/lib/legal/review-actions'

export default function ApproveButton({ token }: { token: string }) {
  const [isPending, startTransition] = useTransition()
  const [approved, setApproved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  if (approved) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-xl p-6 text-center">
        <p className="text-green-700 font-semibold text-lg">✓ Contract Approved</p>
        <p className="text-green-600 text-sm mt-1">The contract owner has been notified.</p>
      </div>
    )
  }

  if (confirming) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-center space-y-3">
        <p className="text-amber-800 font-medium">Confirm approval?</p>
        <p className="text-amber-700 text-sm">This action cannot be undone.</p>
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <div className="flex gap-3 justify-center">
          <button onClick={() => setConfirming(false)}
            className="text-sm border border-gray-300 rounded-lg px-4 py-2 text-gray-600 hover:bg-gray-50">
            Cancel
          </button>
          <button
            disabled={isPending}
            onClick={() => startTransition(async () => {
              const result = await approveViaToken(token)
              if (result?.error) { setError(result.error); setConfirming(false) }
              else setApproved(true)
            })}
            className="text-sm bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-medium rounded-lg px-6 py-2">
            {isPending ? 'Approving…' : 'Yes, Approve'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button onClick={() => setConfirming(true)}
        className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl px-6 py-3">
        Approve Contract
      </button>
    </div>
  )
}
