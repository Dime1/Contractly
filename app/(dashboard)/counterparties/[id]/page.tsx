import { notFound, redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getCounterpartyDetail } from '@/lib/contracts/counterparty-query'
import Link from 'next/link'
import type { ContractStatus, ContractCategory, CounterpartyRole } from '@prisma/client'

const STATUS_LABELS: Record<ContractStatus, string> = {
  DRAFT: 'Draft',
  PENDING_SIGNATURE: 'Pending Signature',
  ACTIVE: 'Active',
  INACTIVE_EXPIRED: 'Expired',
  INACTIVE_TERMINATED: 'Terminated',
  INACTIVE_SUPERSEDED: 'Superseded',
  ARCHIVED: 'Archived',
}

const STATUS_COLORS: Record<ContractStatus, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  PENDING_SIGNATURE: 'bg-blue-100 text-blue-700',
  ACTIVE: 'bg-green-100 text-green-700',
  INACTIVE_EXPIRED: 'bg-red-100 text-red-700',
  INACTIVE_TERMINATED: 'bg-orange-100 text-orange-700',
  INACTIVE_SUPERSEDED: 'bg-purple-100 text-purple-700',
  ARCHIVED: 'bg-gray-100 text-gray-500',
}

const CATEGORY_LABELS: Record<ContractCategory, string> = {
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

const ROLE_LABELS: Record<CounterpartyRole, string> = {
  CLIENT: 'Client',
  VENDOR: 'Vendor',
  PARTNER: 'Partner',
  EMPLOYEE: 'Employee',
  CONTRACTOR: 'Contractor',
  LANDLORD: 'Landlord',
  OTHER: 'Other',
}

function formatKobo(kobo: number): string {
  return (kobo / 100).toLocaleString('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  })
}

export default async function CounterpartyDetailPage({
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

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) redirect('/login')

  const counterparty = await getCounterpartyDetail(id, member.workspaceId)
  if (!counterparty) notFound()

  const totalActiveContracts = counterparty.contracts.filter(c => c.status === 'ACTIVE').length
  const totalValueKobo = counterparty.contracts
    .filter(c => c.status === 'ACTIVE')
    .reduce((sum, c) => sum + (c.contractValueKobo ?? 0), 0)

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link href="/contracts" className="text-sm text-gray-400 hover:text-gray-600">
              Contracts
            </Link>
            <span className="text-gray-300">/</span>
            <span className="text-sm text-gray-600">Counterparty</span>
          </div>
          <h1 className="text-2xl font-semibold text-gray-900">{counterparty.name}</h1>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-sm text-gray-500">
              {ROLE_LABELS[counterparty.role] ?? counterparty.role}
            </span>
            {counterparty.contactInfo && (
              <>
                <span className="text-gray-300">·</span>
                <span className="text-sm text-gray-500">{counterparty.contactInfo}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-xs text-gray-400 uppercase tracking-wide font-semibold mb-1">
            Active Contracts
          </p>
          <p className="text-3xl font-bold text-gray-900">{totalActiveContracts}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-xs text-gray-400 uppercase tracking-wide font-semibold mb-1">
            Total Active Value
          </p>
          <p className="text-2xl font-bold text-gray-900">
            {totalValueKobo > 0 ? formatKobo(totalValueKobo) : '—'}
          </p>
        </div>
      </div>

      {/* Contracts list */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">
            All Contracts ({counterparty.contracts.length})
          </h2>
        </div>
        {counterparty.contracts.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm text-gray-400">No contracts with this counterparty.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {counterparty.contracts.map(c => (
              <Link
                key={c.id}
                href={`/contracts/${c.id}`}
                className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 truncate">{c.title}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{CATEGORY_LABELS[c.category]}</p>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  {c.endDate && (
                    <span className="text-xs text-gray-400">
                      {c.endDate.split('T')[0]}
                    </span>
                  )}
                  {c.daysUntilExpiry != null &&
                    c.daysUntilExpiry <= 30 &&
                    c.status === 'ACTIVE' && (
                      <span className="text-xs text-amber-600 font-medium">
                        {c.daysUntilExpiry}d left
                      </span>
                    )}
                  {c.contractValueKobo != null && (
                    <span className="text-xs text-gray-500">
                      {formatKobo(c.contractValueKobo)}
                    </span>
                  )}
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLORS[c.status]}`}
                  >
                    {STATUS_LABELS[c.status]}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
