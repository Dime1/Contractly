import { prisma } from '@/lib/db/client'
import type { ContractStatus, ContractCategory } from '@prisma/client'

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

export async function getContractList(workspaceId: string): Promise<ContractListItem[]> {
  const contracts = await prisma.contract.findMany({
    where: { workspaceId },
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
