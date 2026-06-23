import { prisma } from '@/lib/db/client'
import type { ContractStatus, ContractCategory, CounterpartyRole } from '@prisma/client'

export type CounterpartyDetail = {
  id: string
  name: string
  role: CounterpartyRole
  contactInfo: string | null
  contracts: {
    id: string
    title: string
    status: ContractStatus
    category: ContractCategory
    effectiveDate: string
    endDate: string | null
    contractValueKobo: number | null
    daysUntilExpiry: number | null
  }[]
}

export async function getCounterpartyDetail(
  counterpartyId: string,
  workspaceId: string
): Promise<CounterpartyDetail | null> {
  const counterparty = await prisma.counterparty.findFirst({
    where: { id: counterpartyId, workspaceId },
    include: {
      contracts: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, title: true, status: true, category: true,
          effectiveDate: true, endDate: true, contractValueKobo: true,
        },
      },
    },
  })
  if (!counterparty) return null

  const today = new Date()
  return {
    id: counterparty.id,
    name: counterparty.name,
    role: counterparty.role,
    contactInfo: counterparty.contactInfo,
    contracts: counterparty.contracts.map(c => ({
      id: c.id,
      title: c.title,
      status: c.status,
      category: c.category,
      effectiveDate: c.effectiveDate.toISOString(),
      endDate: c.endDate?.toISOString() ?? null,
      contractValueKobo: c.contractValueKobo,
      daysUntilExpiry: c.endDate
        ? Math.ceil((c.endDate.getTime() - today.getTime()) / 86400000)
        : null,
    })),
  }
}
