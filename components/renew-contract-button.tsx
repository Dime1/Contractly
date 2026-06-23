'use client'

import { useState, useTransition } from 'react'
import { RefreshCw } from 'lucide-react'
import { renewContract } from '@/lib/contracts/actions'

export default function RenewContractButton({ contractId }: { contractId: string }) {
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleRenew = () => {
    setError(null)
    startTransition(async () => {
      const result = await renewContract(contractId)
      if (result?.error) setError(result.error)
      // On success, renewContract calls redirect() server-side
    })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={handleRenew}
        disabled={isPending}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-indigo-300 rounded-lg text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 transition-colors"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        {isPending ? 'Creating renewal…' : 'Start Renewal'}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  )
}
