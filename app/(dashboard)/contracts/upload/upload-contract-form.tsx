'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { extractContractFromPdf } from '@/lib/contracts/extract-actions'
import { createContract } from '@/lib/contracts/actions'

const CATEGORY_OPTIONS = [
  { value: 'VENDOR_SUPPLIER', label: 'Vendor / Supplier' },
  { value: 'CLIENT_CUSTOMER', label: 'Client / Customer' },
  { value: 'DISTRIBUTION_RESELLER', label: 'Distribution / Reseller' },
  { value: 'LOAN_FINANCING', label: 'Loan / Financing' },
  { value: 'EMPLOYMENT', label: 'Employment' },
  { value: 'CONTRACTOR_FREELANCER', label: 'Contractor / Freelancer' },
  { value: 'NDA', label: 'NDA' },
  { value: 'TERMINATION_SETTLEMENT', label: 'Termination / Settlement' },
  { value: 'LEASE_TENANCY', label: 'Lease / Tenancy' },
  { value: 'PARTNERSHIP_JV', label: 'Partnership / JV' },
  { value: 'SHAREHOLDER_GOVERNANCE', label: 'Shareholder / Governance' },
  { value: 'OTHER', label: 'Other' },
]
const ROLE_OPTIONS = [
  { value: 'CLIENT', label: 'Client' },
  { value: 'VENDOR', label: 'Vendor' },
  { value: 'PARTNER', label: 'Partner' },
  { value: 'EMPLOYEE', label: 'Employee' },
  { value: 'LANDLORD', label: 'Landlord' },
  { value: 'OTHER', label: 'Other' },
]
const RENEWAL_OPTIONS = [
  { value: 'AUTO_RENEW', label: 'Auto-renew' },
  { value: 'MANUAL_RENEW', label: 'Manual renew' },
  { value: 'FIXED_TERM', label: 'Fixed term (no renewal)' },
]

export default function UploadContractForm() {
  const [extractState, extractAction, extractPending] = useActionState(extractContractFromPdf, null)
  const [createState, createAction, createPending] = useActionState(createContract, null)

  // When extraction succeeds, show the review form
  const extracted = extractState && 'extracted' in extractState ? extractState.extracted : null
  const extractError = extractState && 'error' in extractState ? extractState.error : null
  const createError = createState && 'error' in createState ? createState.error : null

  if (!extracted) {
    // Stage 1: Upload
    return (
      <div className="max-w-lg mx-auto p-6">
        <div className="mb-6">
          <Link href="/contracts" className="text-sm text-gray-500 hover:text-gray-700">← Back to Contracts</Link>
          <h1 className="text-xl font-semibold text-gray-900 mt-2">Upload Existing Contract</h1>
          <p className="text-sm text-gray-500 mt-1">Upload a PDF and Claude will extract the key details for you to review.</p>
        </div>

        <form action={extractAction} className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          {extractError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{extractError}</div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Contract PDF</label>
            <input
              type="file"
              name="contract_pdf"
              accept=".pdf"
              required
              className="block w-full text-sm text-gray-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-gray-300 file:text-sm file:font-medium file:bg-white file:text-gray-700 hover:file:bg-gray-50"
            />
            <p className="text-xs text-gray-400 mt-1">PDF only, max 10 MB</p>
          </div>

          <button
            type="submit"
            disabled={extractPending}
            className="w-full py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {extractPending ? 'Extracting details…' : 'Extract Details'}
          </button>
        </form>
      </div>
    )
  }

  // Stage 2: Review extracted data
  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="mb-6">
        <Link href="/contracts/upload" className="text-sm text-gray-500 hover:text-gray-700">← Upload different file</Link>
        <h1 className="text-xl font-semibold text-gray-900 mt-2">Review Extracted Details</h1>
        <p className="text-sm text-gray-500 mt-1">AI extracted these details from your PDF. Review and correct before saving.</p>
      </div>

      <div className="mb-4 p-3 bg-indigo-50 border border-indigo-200 rounded-lg text-sm text-indigo-700">
        Extracted from: <strong>{extractState && 'filename' in extractState ? extractState.filename : ''}</strong>
      </div>

      <form action={createAction} encType="multipart/form-data" className="bg-white border border-gray-200 rounded-xl p-6 space-y-5">
        {createError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{createError}</div>
        )}

        {/* Hidden field: starting_point — use AI_GENERATED as closest match for uploaded contracts */}
        <input type="hidden" name="starting_point" value="AI_GENERATED" />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Contract Title *</label>
          <input type="text" name="title" defaultValue={extracted.title} required
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
          <select name="category" defaultValue={extracted.category} required
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
            {CATEGORY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Counterparty Name *</label>
            <input type="text" name="counterparty_name" defaultValue={extracted.counterpartyName} required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Counterparty Role *</label>
            <select name="counterparty_role" defaultValue={extracted.counterpartyRole} required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
              {ROLE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Counterparty Contact (email / phone)</label>
          <input type="text" name="counterparty_contact" defaultValue={extracted.counterpartyContact ?? ''}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Effective Date *</label>
            <input type="date" name="effective_date" defaultValue={extracted.effectiveDate ?? ''} required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
            <input type="date" name="end_date" defaultValue={extracted.endDate ?? ''}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Renewal Type *</label>
            <select name="renewal_type" defaultValue={extracted.renewalType} required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
              {RENEWAL_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notice Period (days)</label>
            <input type="number" name="notice_period_days" defaultValue={extracted.noticePeriodDays ?? 30} min={0}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Contract Value (&#8358;)</label>
          <input type="number" name="contract_value" defaultValue={extracted.contractValueNaira ?? ''} min={0} step="0.01"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button type="submit" disabled={createPending}
            className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors">
            {createPending ? 'Creating…' : 'Create Contract'}
          </button>
          <Link href="/contracts" className="px-5 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
