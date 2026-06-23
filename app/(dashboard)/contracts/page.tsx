import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractListForMember } from '@/lib/contracts/list-query'
import type { ContractListFilters } from '@/lib/contracts/list-query'
import { ContractRepositoryClient } from '@/components/contract-repository-client'
import type { ContractStatus, ContractCategory } from '@prisma/client'

const VALID_STATUSES = ['DRAFT','PENDING_SIGNATURE','ACTIVE','INACTIVE_EXPIRED','INACTIVE_TERMINATED','INACTIVE_SUPERSEDED','ARCHIVED'] as const
const VALID_CATEGORIES = ['VENDOR_SUPPLIER','CLIENT_CUSTOMER','DISTRIBUTION_RESELLER','LOAN_FINANCING','EMPLOYMENT','CONTRACTOR_FREELANCER','NDA','TERMINATION_SETTLEMENT','LEASE_TENANCY','PARTNERSHIP_JV','SHAREHOLDER_GOVERNANCE','OTHER'] as const
function isValidStatus(s: string): boolean { return (VALID_STATUSES as readonly string[]).includes(s) }
function isValidCategory(s: string): boolean { return (VALID_CATEGORIES as readonly string[]).includes(s) }

export default async function ContractsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; category?: string }>
}) {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) notFound()

  const { q, status, category } = await searchParams

  const filters: ContractListFilters = {}
  if (q) filters.search = q
  if (status && isValidStatus(status)) filters.status = status as ContractStatus
  if (category && isValidCategory(category)) filters.category = category as ContractCategory

  const contracts = await getContractListForMember(member.id, member.workspaceId, filters)

  return (
    <ContractRepositoryClient
      contracts={contracts}
      initialSearch={q ?? ''}
      initialStatus={status ?? ''}
      initialCategory={category ?? ''}
    />
  )
}
