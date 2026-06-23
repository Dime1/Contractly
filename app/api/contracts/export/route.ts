import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractListForMember } from '@/lib/contracts/list-query'
import type { ContractListFilters } from '@/lib/contracts/list-query'
import type { ContractStatus, ContractCategory } from '@prisma/client'

const VALID_STATUSES = ['DRAFT','PENDING_SIGNATURE','ACTIVE','INACTIVE_EXPIRED','INACTIVE_TERMINATED','INACTIVE_SUPERSEDED','ARCHIVED']
const VALID_CATEGORIES = ['VENDOR_SUPPLIER','CLIENT_CUSTOMER','DISTRIBUTION_RESELLER','LOAN_FINANCING','EMPLOYMENT','CONTRACTOR_FREELANCER','NDA','TERMINATION_SETTLEMENT','LEASE_TENANCY','PARTNERSHIP_JV','SHAREHOLDER_GOVERNANCE','OTHER']

const STATUS_LABELS: Record<ContractStatus, string> = {
  DRAFT: 'Draft', PENDING_SIGNATURE: 'Pending Signature', ACTIVE: 'Active',
  INACTIVE_EXPIRED: 'Expired', INACTIVE_TERMINATED: 'Terminated',
  INACTIVE_SUPERSEDED: 'Superseded', ARCHIVED: 'Archived',
}

const CATEGORY_LABELS: Record<ContractCategory, string> = {
  VENDOR_SUPPLIER: 'Vendor / Supplier', CLIENT_CUSTOMER: 'Client / Customer',
  DISTRIBUTION_RESELLER: 'Distribution / Reseller', LOAN_FINANCING: 'Loan / Financing',
  EMPLOYMENT: 'Employment', CONTRACTOR_FREELANCER: 'Contractor / Freelancer',
  NDA: 'NDA', TERMINATION_SETTLEMENT: 'Termination / Settlement',
  LEASE_TENANCY: 'Lease / Tenancy', PARTNERSHIP_JV: 'Partnership / JV',
  SHAREHOLDER_GOVERNANCE: 'Shareholder / Governance', OTHER: 'Other',
}

function formatKobo(kobo: number | null): string {
  if (kobo == null) return ''
  return (kobo / 100).toFixed(2)
}

function escapeCSV(val: string | null | undefined): string {
  if (val == null) return ''
  const str = String(val)
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new NextResponse('Unauthorized', { status: 401 })

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) return new NextResponse('Unauthorized', { status: 401 })

  // Read filters from query params
  const url = new URL(request.url)
  const q = url.searchParams.get('q') ?? undefined
  const status = url.searchParams.get('status') ?? undefined
  const category = url.searchParams.get('category') ?? undefined

  const filters: ContractListFilters = {}
  if (q) filters.search = q
  if (status && VALID_STATUSES.includes(status)) filters.status = status as ContractStatus
  if (category && VALID_CATEGORIES.includes(category)) filters.category = category as ContractCategory

  const contracts = await getContractListForMember(member.id, member.workspaceId, filters)

  const headers = ['Title', 'Status', 'Category', 'Counterparty', 'End Date', 'Days Until Expiry', 'Value (NGN)']
  const rows = contracts.map(c => [
    escapeCSV(c.title),
    escapeCSV(STATUS_LABELS[c.status]),
    escapeCSV(CATEGORY_LABELS[c.category]),
    escapeCSV(c.counterpartyName),
    escapeCSV(c.endDate ? new Date(c.endDate).toISOString().split('T')[0] : null),
    escapeCSV(c.daysUntilExpiry != null ? String(c.daysUntilExpiry) : null),
    escapeCSV(formatKobo(c.contractValueKobo)),
  ])

  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n')
  const date = new Date().toISOString().split('T')[0]

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="contracts-${date}.csv"`,
    },
  })
}
