import { prisma } from '@/lib/db/client'

export async function submitForLegalReview(
  contractId: string,
  approverId: string
): Promise<void> {
  await prisma.contract.update({
    where: { id: contractId },
    data: { legalApprovalStatus: 'PENDING', legalApproverId: approverId },
  })
}

export async function approveLegalReview(contractId: string): Promise<void> {
  await prisma.contract.update({
    where: { id: contractId },
    data: { legalApprovalStatus: 'APPROVED', legalApprovedAt: new Date() },
  })
}

export async function autoApprove(contractId: string): Promise<void> {
  await prisma.contract.update({
    where: { id: contractId },
    data: { legalApprovalStatus: 'APPROVED', legalApprovedAt: new Date() },
  })
}

export async function requestOverride(
  contractId: string,
  requestedById: string,
  reason: string
): Promise<void> {
  await prisma.legalOverrideRequest.create({
    data: { contractId, requestedById, reason, status: 'PENDING' },
  })
}

export async function reviewOverride(
  overrideId: string,
  contractId: string,
  reviewedById: string,
  approved: boolean
): Promise<void> {
  await prisma.legalOverrideRequest.update({
    where: { id: overrideId },
    data: {
      status: approved ? 'APPROVED' : 'DENIED',
      reviewedById,
      reviewedAt: new Date(),
    },
  })
  if (approved) {
    await prisma.contract.update({
      where: { id: contractId },
      data: { legalApprovalStatus: 'APPROVED', legalApprovedAt: new Date() },
    })
  }
}
