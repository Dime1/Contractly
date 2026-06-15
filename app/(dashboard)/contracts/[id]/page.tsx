import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractById } from '@/lib/db/contracts'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  PENDING_SIGNATURE: 'Pending Signature',
  ACTIVE: 'Active',
  INACTIVE_EXPIRED: 'Inactive – Expired',
  INACTIVE_TERMINATED: 'Inactive – Terminated',
  INACTIVE_SUPERSEDED: 'Inactive – Superseded',
  ARCHIVED: 'Archived',
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  PENDING_SIGNATURE: 'bg-yellow-100 text-yellow-700',
  ACTIVE: 'bg-green-100 text-green-700',
  INACTIVE_EXPIRED: 'bg-red-100 text-red-600',
  INACTIVE_TERMINATED: 'bg-red-100 text-red-600',
  INACTIVE_SUPERSEDED: 'bg-gray-100 text-gray-500',
  ARCHIVED: 'bg-gray-100 text-gray-500',
}

const CATEGORY_LABELS: Record<string, string> = {
  VENDOR_SUPPLIER: 'Vendor / Supplier',
  CLIENT_CUSTOMER: 'Client / Customer',
  DISTRIBUTION_RESELLER: 'Distribution / Reseller',
  LOAN_FINANCING: 'Loan / Financing',
  EMPLOYMENT: 'Employment',
  CONTRACTOR_FREELANCER: 'Contractor / Freelancer',
  NDA: 'NDA',
  TERMINATION_SETTLEMENT: 'Termination / Settlement',
  LEASE_TENANCY: 'Lease / Tenancy',
  PARTNERSHIP_JV: 'Partnership / JV',
  SHAREHOLDER_GOVERNANCE: 'Shareholder / Governance',
  OTHER: 'Other',
}

const RENEWAL_LABELS: Record<string, string> = {
  MANUAL: 'Manual Renewal Required',
  AUTO_EVERGREEN: 'Auto-Renews Unless Cancelled',
  FIXED_TERM: 'Fixed Term (No Renewal)',
  ONE_TIME: 'One-Time / Project-Based',
}

const COUNTERPARTY_ROLE_LABELS: Record<string, string> = {
  CLIENT: 'Client',
  VENDOR: 'Vendor',
  EMPLOYEE: 'Employee',
  CONTRACTOR: 'Contractor',
  LANDLORD: 'Landlord',
  PARTNER: 'Partner',
  OTHER: 'Other',
}

function formatDate(date: Date | null): string {
  if (!date) return '—'
  return new Intl.DateTimeFormat('en-NG', {
    timeZone: 'Africa/Lagos',
    dateStyle: 'medium',
  }).format(date)
}

function formatNaira(kobo: number | null): string {
  if (kobo === null) return '—'
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
  }).format(kobo / 100)
}

export default async function ContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  })
  if (!member) redirect('/login')

  const contract = await getContractById(id, member.workspaceId)
  if (!contract) notFound()

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link
            href="/contracts"
            className="text-xs text-gray-400 hover:text-gray-600 mb-1 inline-block"
          >
            ← Contracts
          </Link>
          <h1 className="text-xl font-semibold text-gray-900">{contract.title}</h1>
        </div>
        <span
          className={`text-xs font-medium px-3 py-1 rounded-full ${
            STATUS_COLORS[contract.status] ?? 'bg-gray-100 text-gray-600'
          }`}
        >
          {STATUS_LABELS[contract.status] ?? contract.status}
        </span>
      </div>

      {/* Contract fields */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4 mb-6">
        <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">
          Details
        </h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <div>
            <dt className="text-gray-500">Category</dt>
            <dd className="font-medium text-gray-900">
              {CATEGORY_LABELS[contract.category] ?? contract.category}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Renewal Type</dt>
            <dd className="font-medium text-gray-900">
              {RENEWAL_LABELS[contract.renewalType] ?? contract.renewalType}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Effective Date</dt>
            <dd className="font-medium text-gray-900">
              {formatDate(contract.effectiveDate)}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">End Date</dt>
            <dd className="font-medium text-gray-900">
              {contract.endDate
                ? formatDate(contract.endDate)
                : contract.termLengthMonths
                ? `${contract.termLengthMonths} months`
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Notice Period</dt>
            <dd className="font-medium text-gray-900">
              {contract.noticePeriodDays} days
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Contract Value</dt>
            <dd className="font-medium text-gray-900">
              {formatNaira(contract.contractValueKobo)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Counterparty */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-2 mb-6">
        <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide mb-3">
          Counterparty
        </h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <div>
            <dt className="text-gray-500">Name</dt>
            <dd className="font-medium text-gray-900">{contract.counterparty.name}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Role</dt>
            <dd className="font-medium text-gray-900">
              {COUNTERPARTY_ROLE_LABELS[contract.counterparty.role] ??
                contract.counterparty.role}
            </dd>
          </div>
          {contract.counterparty.contactInfo && (
            <div className="col-span-2">
              <dt className="text-gray-500">Contact</dt>
              <dd className="font-medium text-gray-900">
                {contract.counterparty.contactInfo}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {/* Status history */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide mb-4">
          Status History
        </h2>
        <ol className="space-y-3">
          {contract.statusEvents.map((event) => (
            <li key={event.id} className="flex items-start gap-3 text-sm">
              <span className="mt-0.5 w-2 h-2 rounded-full bg-blue-400 flex-shrink-0" />
              <div>
                <p className="text-gray-700">
                  {event.fromStatus
                    ? `${STATUS_LABELS[event.fromStatus] ?? event.fromStatus} → `
                    : 'Created as '}
                  <span className="font-medium">
                    {STATUS_LABELS[event.toStatus] ?? event.toStatus}
                  </span>
                  {event.note && (
                    <span className="text-gray-500"> — {event.note}</span>
                  )}
                </p>
                <p className="text-xs text-gray-400">
                  {formatDate(event.createdAt)} ·{' '}
                  {event.triggeredBy === 'user' ? 'Manual' : 'System'}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
