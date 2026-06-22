import { generateReviewToken, validateReviewToken, useReviewToken, revokeReviewToken, getContractReviewTokens } from '../review-tokens'
import { prisma } from '@/lib/db/client'
import { ContractReviewToken } from '@prisma/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    contractReviewToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
  },
}))

beforeEach(() => jest.clearAllMocks())

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
const pastDate = new Date(Date.now() - 1000)

const mockToken = {
  id: 'rt-1', contractId: 'ct-1', token: 'tok-abc', createdById: 'member-1',
  expiresAt: futureDate, revokedAt: null, usedAt: null, createdAt: new Date(),
}

describe('generateReviewToken', () => {
  it('creates a token with 7-day expiry', async () => {
    jest.mocked(prisma.contractReviewToken.create).mockResolvedValue(mockToken as unknown as ContractReviewToken)
    await generateReviewToken('ct-1', 'member-1')
    const call = jest.mocked(prisma.contractReviewToken.create).mock.calls[0][0]
    expect(call.data).toMatchObject({ contractId: 'ct-1', createdById: 'member-1' })
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000
    expect((call.data as { expiresAt: Date }).expiresAt.getTime()).toBeGreaterThan(Date.now() + sevenDaysMs - 5000)
    expect((call.data as { expiresAt: Date }).expiresAt.getTime()).toBeLessThan(Date.now() + sevenDaysMs + 5000)
  })
})

describe('validateReviewToken', () => {
  it('returns token when valid', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue(mockToken as unknown as ContractReviewToken)
    const result = await validateReviewToken('tok-abc')
    expect(result).toEqual({ valid: true, token: mockToken })
  })

  it('returns invalid when token not found', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue(null)
    const result = await validateReviewToken('bad-token')
    expect(result).toEqual({ valid: false, reason: 'not_found' })
  })

  it('returns invalid when expired', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue({
      ...mockToken, expiresAt: pastDate,
    } as unknown as ContractReviewToken)
    const result = await validateReviewToken('tok-abc')
    expect(result).toEqual({ valid: false, reason: 'expired' })
  })

  it('returns invalid when already used', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue({
      ...mockToken, usedAt: new Date(),
    } as unknown as ContractReviewToken)
    const result = await validateReviewToken('tok-abc')
    expect(result).toEqual({ valid: false, reason: 'used' })
  })

  it('returns invalid when revoked', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue({
      ...mockToken, revokedAt: new Date(),
    } as unknown as ContractReviewToken)
    const result = await validateReviewToken('tok-abc')
    expect(result).toEqual({ valid: false, reason: 'revoked' })
  })
})

describe('useReviewToken', () => {
  it('sets usedAt on the token', async () => {
    jest.mocked(prisma.contractReviewToken.update).mockResolvedValue({} as unknown as ContractReviewToken)
    await useReviewToken('rt-1')
    expect(prisma.contractReviewToken.update).toHaveBeenCalledWith({
      where: { id: 'rt-1' },
      data: { usedAt: expect.any(Date) },
    })
  })
})

describe('revokeReviewToken', () => {
  it('sets revokedAt on the token', async () => {
    jest.mocked(prisma.contractReviewToken.update).mockResolvedValue({} as unknown as ContractReviewToken)
    await revokeReviewToken('rt-1')
    expect(prisma.contractReviewToken.update).toHaveBeenCalledWith({
      where: { id: 'rt-1' },
      data: { revokedAt: expect.any(Date) },
    })
  })
})

describe('getContractReviewTokens', () => {
  it('returns tokens for the contract ordered by createdAt desc', async () => {
    const tokens = [mockToken]
    jest.mocked(prisma.contractReviewToken.findMany).mockResolvedValue(tokens as unknown as ContractReviewToken[])
    const result = await getContractReviewTokens('ct-1')
    expect(prisma.contractReviewToken.findMany).toHaveBeenCalledWith({
      where: { contractId: 'ct-1' },
      orderBy: { createdAt: 'desc' },
    })
    expect(result).toEqual(tokens)
  })
})
