'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { sendForSignature } from '@/lib/esign/signature-actions'
import type { ContractStatus } from '@prisma/client'

type Props = {
  contractId: string
  contractStatus: ContractStatus
  counterpartyEmail: string | null
  signedFileUrl: string | null
  docusealSubmissionId: number | null
}

export default function SignaturePanel({
  contractId,
  contractStatus,
  counterpartyEmail,
  signedFileUrl,
  docusealSubmissionId,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [signerEmail, setSignerEmail] = useState(counterpartyEmail ?? '')
  const [signerName, setSignerName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const isSent = contractStatus === 'PENDING_SIGNATURE' && !!docusealSubmissionId

  if (contractStatus === 'ACTIVE' && signedFileUrl) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-gray-900">Signature</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-green-700 bg-green-50 border border-green-100 px-2 py-1 rounded-full">
            ✓ Signed
          </span>
        </div>
        <a
          href={signedFileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full text-center text-sm text-blue-600 border border-blue-200 rounded-lg px-4 py-2 hover:bg-blue-50"
        >
          Download Signed Contract
        </a>
      </div>
    )
  }

  if (isSent) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-gray-900">Signature</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-amber-700 bg-amber-50 border border-amber-100 px-2 py-1 rounded-full">
            Awaiting Signature
          </span>
        </div>
        <p className="text-xs text-gray-400">
          DocuSeal has emailed the signing link to the counterparty. The contract will move to Active once signed.
        </p>
      </div>
    )
  }

  const canSend = contractStatus === 'DRAFT' || contractStatus === 'PENDING_SIGNATURE'

  if (!canSend) {
    return null
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
      <h3 className="text-sm font-semibold text-gray-900">Send for Signature</h3>
      <p className="text-xs text-gray-500">
        DocuSeal will email a signing link to the counterparty.
      </p>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="space-y-2">
        <input
          type="email"
          placeholder="Counterparty email"
          value={signerEmail}
          onChange={e => setSignerEmail(e.target.value)}
          className="w-full text-xs border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="text"
          placeholder="Counterparty name (for DocuSeal)"
          value={signerName}
          onChange={e => setSignerName(e.target.value)}
          className="w-full text-xs border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <button
        disabled={isPending || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signerEmail) || !signerName.trim()}
        onClick={() => startTransition(async () => {
          setError(null)
          const result = await sendForSignature(contractId, signerEmail, signerName)
          if (result?.error) setError(result.error)
          else router.refresh()
        })}
        className="w-full text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-xl px-4 py-2.5"
      >
        {isPending ? 'Sending…' : 'Send for Signature'}
      </button>
    </div>
  )
}
