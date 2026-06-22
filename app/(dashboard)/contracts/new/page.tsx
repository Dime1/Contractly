'use client'

import { useState, useActionState } from 'react'
import Link from 'next/link'
import { createContractFromTemplate, createContractUserUpload, createContractAiDraft } from '@/lib/contracts/drafting-actions'

type StartingPoint = 'SYSTEM_TEMPLATE' | 'USER_TEMPLATE' | 'AI_GENERATED' | null

const CATEGORIES = [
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

const RENEWAL_TYPES = [
  { value: 'MANUAL', label: 'Manual Renewal Required' },
  { value: 'AUTO_EVERGREEN', label: 'Auto-Renews Unless Cancelled' },
  { value: 'FIXED_TERM', label: 'Fixed Term (No Renewal)' },
  { value: 'ONE_TIME', label: 'One-Time / Project-Based' },
]

const COUNTERPARTY_ROLES = [
  { value: 'CLIENT', label: 'Client' },
  { value: 'VENDOR', label: 'Vendor' },
  { value: 'EMPLOYEE', label: 'Employee' },
  { value: 'CONTRACTOR', label: 'Contractor' },
  { value: 'LANDLORD', label: 'Landlord' },
  { value: 'PARTNER', label: 'Partner' },
  { value: 'OTHER', label: 'Other' },
]

const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'
const labelCls = 'block text-sm font-medium text-gray-700 mb-1'
const selectCls = inputCls + ' bg-white'

const STARTING_POINTS = [
  {
    value: 'SYSTEM_TEMPLATE' as const,
    title: 'Use System Template',
    description: "Start from a pre-built Nigerian-law template for your contract category.",
    icon: '📄',
  },
  {
    value: 'USER_TEMPLATE' as const,
    title: 'Upload Your Own',
    description: "Upload a PDF or Word doc as reference. You'll fill in sections manually.",
    icon: '⬆️',
  },
  {
    value: 'AI_GENERATED' as const,
    title: 'AI Generate',
    description: 'Answer a short questionnaire and Claude will draft the contract sections.',
    icon: '✨',
  },
]

function MetadataForm({
  startingPoint,
  onBack,
}: {
  startingPoint: StartingPoint
  onBack: () => void
}) {
  const action =
    startingPoint === 'SYSTEM_TEMPLATE'
      ? createContractFromTemplate
      : startingPoint === 'USER_TEMPLATE'
      ? createContractUserUpload
      : createContractAiDraft

  const [state, formAction, pending] = useActionState(action, null)

  return (
    <form action={formAction} encType="multipart/form-data" className="space-y-8">
      {state?.error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {state.error}
        </p>
      )}

      <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Contract Details</h2>

        <div>
          <label htmlFor="title" className={labelCls}>Title <span className="text-red-500">*</span></label>
          <input id="title" name="title" type="text" required className={inputCls} />
        </div>

        <div>
          <label htmlFor="category" className={labelCls}>Category <span className="text-red-500">*</span></label>
          <select id="category" name="category" required className={selectCls}>
            <option value="">Select a category</option>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="effective_date" className={labelCls}>Effective Date <span className="text-red-500">*</span></label>
            <input id="effective_date" name="effective_date" type="date" required className={inputCls} />
          </div>
          <div>
            <label htmlFor="end_date" className={labelCls}>End Date</label>
            <input id="end_date" name="end_date" type="date" className={inputCls} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="term_length_months" className={labelCls}>Term Length (months)</label>
            <input id="term_length_months" name="term_length_months" type="number" min="1" className={inputCls} placeholder="e.g. 12" />
            <p className="mt-1 text-xs text-gray-400">Use if no fixed end date</p>
          </div>
          <div>
            <label htmlFor="notice_period_days" className={labelCls}>Notice Period (days)</label>
            <input id="notice_period_days" name="notice_period_days" type="number" min="0" defaultValue="30" className={inputCls} />
          </div>
        </div>

        <div>
          <label htmlFor="renewal_type" className={labelCls}>Renewal Type <span className="text-red-500">*</span></label>
          <select id="renewal_type" name="renewal_type" required className={selectCls}>
            <option value="">Select renewal type</option>
            {RENEWAL_TYPES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="contract_value" className={labelCls}>Contract Value (&#8358;)</label>
          <input id="contract_value" name="contract_value" type="number" min="0" step="0.01" className={inputCls} placeholder="e.g. 500000" />
        </div>
      </section>

      <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Counterparty</h2>
        <div>
          <label htmlFor="counterparty_name" className={labelCls}>Name <span className="text-red-500">*</span></label>
          <input id="counterparty_name" name="counterparty_name" type="text" required className={inputCls} />
        </div>
        <div>
          <label htmlFor="counterparty_role" className={labelCls}>Role <span className="text-red-500">*</span></label>
          <select id="counterparty_role" name="counterparty_role" required className={selectCls}>
            <option value="">Select a role</option>
            {COUNTERPARTY_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="counterparty_contact" className={labelCls}>Contact Info</label>
          <input id="counterparty_contact" name="counterparty_contact" type="text" className={inputCls} placeholder="Email, phone, or address" />
        </div>
      </section>

      {startingPoint === 'USER_TEMPLATE' && (
        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Reference Document (Optional)</h2>
          <div>
            <label htmlFor="contract_file" className={labelCls}>Upload contract document</label>
            <input id="contract_file" name="contract_file" type="file" accept=".pdf,.doc,.docx"
              className="w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
            <p className="mt-1 text-xs text-gray-400">PDF, DOC, or DOCX — max 10 MB</p>
          </div>
        </section>
      )}

      <div className="flex gap-3">
        <button type="button" onClick={onBack} className="text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg px-4 py-2">
          ← Back
        </button>
        <button type="submit" disabled={pending}
          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium rounded-lg px-6 py-2 text-sm">
          {pending ? 'Creating…' : startingPoint === 'AI_GENERATED' ? 'Continue to Questionnaire →' : 'Create & Open Editor'}
        </button>
      </div>
    </form>
  )
}

export default function NewContractPage() {
  const [startingPoint, setStartingPoint] = useState<StartingPoint>(null)

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">New Contract</h1>
        {!startingPoint && (
          <Link href="/contracts" className="text-sm text-gray-500 hover:text-gray-700">← Back</Link>
        )}
      </div>

      {!startingPoint ? (
        <div className="space-y-4">
          <p className="text-sm text-gray-600 mb-6">How would you like to start this contract?</p>
          {STARTING_POINTS.map((sp) => (
            <button key={sp.value} onClick={() => setStartingPoint(sp.value)}
              className="w-full text-left bg-white border border-gray-200 hover:border-blue-400 rounded-xl p-5 transition-colors">
              <div className="flex items-start gap-4">
                <span className="text-2xl">{sp.icon}</span>
                <div>
                  <p className="font-medium text-gray-900">{sp.title}</p>
                  <p className="text-sm text-gray-500 mt-1">{sp.description}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div>
          <p className="text-sm text-gray-500 mb-6">
            {STARTING_POINTS.find(s => s.value === startingPoint)?.title} — fill in the contract details below.
          </p>
          <MetadataForm
            startingPoint={startingPoint}
            onBack={() => setStartingPoint(null)}
          />
        </div>
      )}
    </div>
  )
}
