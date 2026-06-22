'use client'

import { useState, useTransition } from 'react'
import { approveLegalReview } from '@/lib/legal/approval'

export default function LawyerApproveButton({
  contractId,
  contractTitle,
}: {
  contractId: string
  contractTitle: string
}) {
  const [isPending, startTransition] = useTransition()
  const [approved, setApproved] = useState(false)

  if (approved) {
    return (
      <span className="text-sm text-green-700 font-medium bg-green-50 border border-green-200 rounded-lg px-3 py-1.5">
        ✓ Approved
      </span>
    )
  }

  return (
    <button
      onClick={() => startTransition(async () => {
        await approveLegalReview(contractId)
        setApproved(true)
      })}
      disabled={isPending}
      className="text-sm bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-medium rounded-lg px-4 py-1.5"
    >
      {isPending ? 'Approving…' : 'Approve'}
    </button>
  )
}
