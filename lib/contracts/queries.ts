import { prisma } from '@/lib/db/client'
import type { ContractStatus, ContractCategory, RenewalType, CounterpartyRole } from '@prisma/client'

export type ContractDetailData = {
  id: string
  title: string
  status: ContractStatus
  category: ContractCategory
  renewalType: RenewalType
  effectiveDate: string
  endDate: string | null
  termLengthMonths: number | null
  noticePeriodDays: number
  contractValueKobo: number | null
  fileUrl: string | null
  docusealSubmissionId: number | null
  signedFileUrl: string | null
  counterparty: {
    id: string
    name: string
    role: CounterpartyRole
    contactInfo: string | null
  }
  ownerUserId: string
  statusEvents: Array<{
    id: string
    fromStatus: ContractStatus | null
    toStatus: ContractStatus
    triggeredBy: string
    triggeredByUserId: string | null
    note: string | null
    createdAt: string
  }>
}

export async function getContractById(
  contractId: string,
  workspaceId: string
): Promise<ContractDetailData | null> {
  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId },
    include: {
      counterparty: true,
      owner: true,
      statusEvents: { orderBy: { createdAt: 'asc' } },
    },
  })
  if (!contract) return null

  return {
    id: contract.id,
    title: contract.title,
    status: contract.status,
    category: contract.category,
    renewalType: contract.renewalType,
    effectiveDate: contract.effectiveDate.toISOString(),
    endDate: contract.endDate?.toISOString() ?? null,
    termLengthMonths: contract.termLengthMonths,
    noticePeriodDays: contract.noticePeriodDays,
    contractValueKobo: contract.contractValueKobo,
    fileUrl: contract.fileUrl,
    docusealSubmissionId: contract.docusealSubmissionId,
    signedFileUrl: contract.signedFileUrl,
    counterparty: {
      id: contract.counterparty.id,
      name: contract.counterparty.name,
      role: contract.counterparty.role,
      contactInfo: contract.counterparty.contactInfo,
    },
    ownerUserId: contract.owner.userId,
    statusEvents: contract.statusEvents.map(e => ({
      id: e.id,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      triggeredBy: e.triggeredBy,
      triggeredByUserId: e.triggeredByUserId,
      note: e.note,
      createdAt: e.createdAt.toISOString(),
    })),
  }
}
