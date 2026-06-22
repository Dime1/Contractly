import { prisma } from '@/lib/db/client'
import type { ContractReviewToken } from '@prisma/client'

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000

export async function generateReviewToken(
  contractId: string,
  createdById: string
): Promise<ContractReviewToken> {
  return prisma.contractReviewToken.create({
    data: {
      contractId,
      createdById,
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    },
  })
}

type ValidationResult =
  | { valid: true; token: ContractReviewToken }
  | { valid: false; reason: 'not_found' | 'expired' | 'used' | 'revoked' }

export async function validateReviewToken(token: string): Promise<ValidationResult> {
  const record = await prisma.contractReviewToken.findUnique({ where: { token } })
  if (!record) return { valid: false, reason: 'not_found' }
  if (record.revokedAt) return { valid: false, reason: 'revoked' }
  if (record.usedAt) return { valid: false, reason: 'used' }
  if (record.expiresAt < new Date()) return { valid: false, reason: 'expired' }
  return { valid: true, token: record }
}

export async function useReviewToken(id: string): Promise<void> {
  await prisma.contractReviewToken.update({
    where: { id },
    data: { usedAt: new Date() },
  })
}

export async function revokeReviewToken(id: string): Promise<void> {
  await prisma.contractReviewToken.update({
    where: { id },
    data: { revokedAt: new Date() },
  })
}

export async function getContractReviewTokens(contractId: string): Promise<ContractReviewToken[]> {
  return prisma.contractReviewToken.findMany({
    where: { contractId },
    orderBy: { createdAt: 'desc' },
  })
}
