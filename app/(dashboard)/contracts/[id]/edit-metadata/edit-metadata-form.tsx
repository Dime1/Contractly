'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { updateContractMetadata } from '@/lib/contracts/actions'
import type { Contract } from '@prisma/client'

const RENEWAL_TYPES = [
  { value: 'AUTO_RENEW', label: 'Auto-renew' },
  { value: 'MANUAL_RENEW', label: 'Manual renew' },
  { value: 'FIXED_TERM', label: 'Fixed term (no renewal)' },
]

function toDateInput(d: Date | null | undefined): string {
  if (!d) return ''
  return new Date(d).toISOString().split('T')[0]
}

function toNaira(kobo: number | null): string {
  if (kobo == null) return ''
  return (kobo / 100).toFixed(2)
}

export default function EditMetadataForm({ contract }: { contract: Contract }) {
  const [state, action, pending] = useActionState(updateContractMetadata, null)

  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Edit Contract Details</h1>
        <p className="text-sm text-gray-500 mt-1">{contract.title}</p>
      </div>

      <form action={action} className="space-y-5 bg-white rounded-xl border border-gray-200 p-6">
        <input type="hidden" name="contractId" value={contract.id} />

        {state?.error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {state.error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
          <input
            type="text"
            name="title"
            defaultValue={contract.title}
            required
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Effective Date *</label>
            <input
              type="date"
              name="effective_date"
              defaultValue={toDateInput(contract.effectiveDate)}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
            <input
              type="date"
              name="end_date"
              defaultValue={toDateInput(contract.endDate)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Term Length (months)</label>
            <input
              type="number"
              name="term_length_months"
              defaultValue={contract.termLengthMonths ?? ''}
              min={1}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notice Period (days)</label>
            <input
              type="number"
              name="notice_period_days"
              defaultValue={contract.noticePeriodDays}
              min={0}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Renewal Type *</label>
            <select
              name="renewal_type"
              defaultValue={contract.renewalType}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {RENEWAL_TYPES.map(rt => (
                <option key={rt.value} value={rt.value}>{rt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Contract Value (₦)</label>
            <input
              type="number"
              name="contract_value"
              defaultValue={toNaira(contract.contractValueKobo)}
              min={0}
              step="0.01"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={pending}
            className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {pending ? 'Saving…' : 'Save Changes'}
          </button>
          <Link
            href={`/contracts/${contract.id}`}
            className="px-5 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
