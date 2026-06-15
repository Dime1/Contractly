'use client'

import { useState, useTransition, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { applyStatusTransition } from '@/lib/lifecycle/actions'
import { getValidTransitions } from '@/lib/lifecycle/state-machine'
import type { ContractStatus } from '@prisma/client'

const statusLabels: Record<ContractStatus, string> = {
  DRAFT: 'Draft',
  PENDING_SIGNATURE: 'Pending Signature',
  ACTIVE: 'Active',
  INACTIVE_TERMINATED: 'Terminated',
  INACTIVE_EXPIRED: 'Expired',
  INACTIVE_SUPERSEDED: 'Superseded',
  ARCHIVED: 'Archived',
}

interface ContractStatusPanelProps {
  contractId: string
  currentStatus: ContractStatus
}

export function ContractStatusPanel({ contractId, currentStatus }: ContractStatusPanelProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [pendingTermination, setPendingTermination] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPendingTermination(false)
    setNote('')
    setError(null)
  }, [contractId])

  const validTransitions = getValidTransitions(currentStatus)
  if (validTransitions.length === 0) return null

  const handleTransition = (toStatus: ContractStatus, transitionNote?: string) => {
    setError(null)
    startTransition(async () => {
      const result = await applyStatusTransition(contractId, toStatus, transitionNote)
      if (result?.error) {
        setError(result.error)
      } else {
        setPendingTermination(false)
        setNote('')
        router.refresh()
      }
    })
  }

  return (
    <div className="border-t border-gray-200 pt-3 space-y-2">
      <p className="text-gray-500" style={{ fontSize: '11.5px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Change Status
      </p>

      {!pendingTermination && validTransitions.map(toStatus => (
        <button
          key={toStatus}
          onClick={() => {
            if (toStatus === 'INACTIVE_TERMINATED') {
              setPendingTermination(true)
            } else {
              handleTransition(toStatus)
            }
          }}
          disabled={isPending}
          aria-label={`Change status to ${statusLabels[toStatus]}`}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 transition-colors text-left disabled:opacity-50"
          style={{ fontSize: '13px', fontWeight: 500 }}
        >
          → {statusLabels[toStatus]}
        </button>
      ))}

      {pendingTermination && (
        <div className="space-y-2">
          <p className="text-gray-600" style={{ fontSize: '12px' }}>Reason for termination:</p>
          <textarea
            autoFocus
            aria-label="Reason for termination"
            placeholder="Required — describe why this contract is being terminated"
            value={note}
            onChange={e => setNote(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-700 resize-none focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-300"
            style={{ fontSize: '12.5px' }}
          />
          <div className="flex gap-2">
            <button
              onClick={() => { setPendingTermination(false); setNote('') }}
              aria-label="Cancel termination"
              className="flex-1 px-3 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
              style={{ fontSize: '12.5px' }}
            >
              Cancel
            </button>
            <button
              onClick={() => note.trim() && handleTransition('INACTIVE_TERMINATED', note.trim())}
              disabled={isPending || !note.trim()}
              aria-label="Confirm contract termination"
              className="flex-1 px-3 py-2 rounded-lg text-white bg-red-600 hover:bg-red-700 transition-colors disabled:opacity-50"
              style={{ fontSize: '12.5px', fontWeight: 500 }}
            >
              {isPending ? 'Applying…' : 'Confirm'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="text-red-600" style={{ fontSize: '11.5px' }}>{error}</p>
      )}
    </div>
  )
}
