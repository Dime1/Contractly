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

const MS_PER_DAY = 1000 * 60 * 60 * 24

export async function getContractListForMember(
  memberId: string,
  workspaceId: string
): Promise<ContractListItem[]> {
  const member = await prisma.workspaceMember.findFirst({
    where: { id: memberId, workspaceId },
    select: { role: true, categoryScope: true },
  })
  if (!member) return []

  let where: Prisma.ContractWhereInput

  if (member.role === 'ADMIN') {
    where = { workspaceId }
  } else if (member.role === 'MANAGER' && member.categoryScope) {
    where = {
      workspaceId,
      OR: [
        { category: member.categoryScope },
        { ownerId: memberId },
        { participants: { some: { memberId } } },
      ],
    }
  } else if (member.role === 'VIEWER' && member.categoryScope) {
    where = {
      workspaceId,
      OR: [
        { category: member.categoryScope },
        { participants: { some: { memberId } } },
      ],
    }
  } else {
    // MEMBER, or MANAGER/VIEWER without categoryScope (degenerate case)
    where = {
      workspaceId,
      OR: [
        { ownerId: memberId },
        { participants: { some: { memberId } } },
      ],
    }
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
