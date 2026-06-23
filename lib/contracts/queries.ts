import { prisma } from '@/lib/db/client'
import { canEditContract } from '@/lib/permissions'
import type { ContractStatus, ContractCategory, RenewalType, CounterpartyRole, ContractAccessLevel, LegalApprovalStatus } from '@prisma/client'

export type ContractParticipantData = {
  id: string
  memberId: string
  accessLevel: ContractAccessLevel
  addedById: string
}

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
  legalApprovalStatus: LegalApprovalStatus
  legalApprovedAt: string | null
  ownerId: string
  counterparty: {
    id: string
    name: string
    role: CounterpartyRole
    contactInfo: string | null
  }
  ownerUserId: string
  participants: ContractParticipantData[]
  renewedFrom: { id: string; title: string } | null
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
      participants: true,
      renewedFrom: {
        select: { id: true, title: true },
      },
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
    legalApprovalStatus: contract.legalApprovalStatus,
    legalApprovedAt: contract.legalApprovedAt?.toISOString() ?? null,
    ownerId: contract.ownerId,
    counterparty: {
      id: contract.counterparty.id,
      name: contract.counterparty.name,
      role: contract.counterparty.role,
      contactInfo: contract.counterparty.contactInfo,
    },
    ownerUserId: contract.owner.userId,
    renewedFrom: contract.renewedFrom
      ? { id: contract.renewedFrom.id, title: contract.renewedFrom.title }
      : null,
    participants: contract.participants.map(p => ({
      id: p.id,
      memberId: p.memberId,
      accessLevel: p.accessLevel,
      addedById: p.addedById,
    })),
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

export async function assertCanEdit(userId: string, contractId: string): Promise<void> {
  const member = await prisma.workspaceMember.findFirst({
    where: { userId },
    select: { id: true, role: true, categoryScope: true, workspaceId: true },
  })
  if (!member) throw new Error('Forbidden.')

  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId: member.workspaceId },
    select: { id: true, ownerId: true, category: true },
  })
  if (!contract) throw new Error('Not found.')

  const participants = await prisma.contractParticipant.findMany({
    where: { contractId },
    select: { memberId: true, accessLevel: true },
  })

  if (!canEditContract(member, contract, participants)) {
    throw new Error('Forbidden.')
  }
}
