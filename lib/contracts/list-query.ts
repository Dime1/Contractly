import { prisma } from '@/lib/db/client'
import type { ContractStatus, ContractCategory, Prisma } from '@prisma/client'

export type ContractListItem = {
  id: string
  title: string
  status: ContractStatus
  category: ContractCategory
  counterpartyName: string
  contractValueKobo: number | null
  endDate: string | null
  daysUntilExpiry: number | null
}

export type ContractListFilters = {
  search?: string        // matches title OR counterparty name (case-insensitive)
  status?: ContractStatus
  category?: ContractCategory
}

const MS_PER_DAY = 1000 * 60 * 60 * 24

export async function getContractListForMember(
  memberId: string,
  workspaceId: string,
  filters?: ContractListFilters
): Promise<ContractListItem[]> {
  const member = await prisma.workspaceMember.findFirst({
    where: { id: memberId, workspaceId },
    select: { role: true, categoryScope: true },
  })
  if (!member) return []

  let where: Prisma.ContractWhereInput

  if (member.role === 'ADMIN') {
    where = { workspaceId }
  } else if (member.role === 'MANAGER') {
    const orClauses: Prisma.ContractWhereInput[] = [
      { ownerId: memberId },
      { participants: { some: { memberId } } },
    ]
    if (member.categoryScope) orClauses.unshift({ category: member.categoryScope })
    where = { workspaceId, OR: orClauses }
  } else if (member.role === 'VIEWER') {
    const orClauses: Prisma.ContractWhereInput[] = [
      { participants: { some: { memberId } } },
    ]
    if (member.categoryScope) orClauses.unshift({ category: member.categoryScope })
    where = { workspaceId, OR: orClauses }
  } else {
    // MEMBER
    where = {
      workspaceId,
      OR: [
        { ownerId: memberId },
        { participants: { some: { memberId } } },
      ],
    }
  }

  const andClauses: Prisma.ContractWhereInput[] = []

  if (filters?.search) {
    andClauses.push({
      OR: [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { counterparty: { name: { contains: filters.search, mode: 'insensitive' } } },
      ],
    })
  }
  if (filters?.status) {
    andClauses.push({ status: filters.status })
  }
  if (filters?.category) {
    andClauses.push({ category: filters.category })
  }

  if (andClauses.length > 0) {
    where = { AND: [where, ...andClauses] }
  }

  const contracts = await prisma.contract.findMany({
    where,
    include: { counterparty: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
  })

  const today = new Date()

  return contracts.map(c => ({
    id: c.id,
    title: c.title,
    status: c.status,
    category: c.category,
    counterpartyName: c.counterparty?.name ?? '',
    contractValueKobo: c.contractValueKobo,
    endDate: c.endDate?.toISOString() ?? null,
    daysUntilExpiry: c.endDate
      ? Math.ceil((c.endDate.getTime() - today.getTime()) / MS_PER_DAY)
      : null,
  }))
}
