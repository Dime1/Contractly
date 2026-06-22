import { generateReviewToken, validateReviewToken, useReviewToken, revokeReviewToken, getContractReviewTokens } from '../review-tokens'
import { prisma } from '@/lib/db/client'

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
    jest.mocked(prisma.contractReviewToken.create).mockResolvedValue(mockToken as never)
    await generateReviewToken('ct-1', 'member-1')
    expect(prisma.contractReviewToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ contractId: 'ct-1', createdById: 'member-1' }),
      })
    )
  })
})

describe('validateReviewToken', () => {
  it('returns token when valid', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue(mockToken as never)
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
    } as never)
    const result = await validateReviewToken('tok-abc')
    expect(result).toEqual({ valid: false, reason: 'expired' })
  })

  it('returns invalid when already used', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue({
      ...mockToken, usedAt: new Date(),
    } as never)
    const result = await validateReviewToken('tok-abc')
    expect(result).toEqual({ valid: false, reason: 'used' })
  })

  it('returns invalid when revoked', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue({
      ...mockToken, revokedAt: new Date(),
    } as never)
    const result = await validateReviewToken('tok-abc')
    expect(result).toEqual({ valid: false, reason: 'revoked' })
  })
})

describe('useReviewToken', () => {
  it('sets usedAt on the token', async () => {
    jest.mocked(prisma.contractReviewToken.update).mockResolvedValue({} as never)
    await useReviewToken('rt-1')
    expect(prisma.contractReviewToken.update).toHaveBeenCalledWith({
      where: { id: 'rt-1' },
      data: { usedAt: expect.any(Date) },
    })
  })
})

describe('revokeReviewToken', () => {
  it('sets revokedAt on the token', async () => {
    jest.mocked(prisma.contractReviewToken.update).mockResolvedValue({} as never)
    await revokeReviewToken('rt-1')
    expect(prisma.contractReviewToken.update).toHaveBeenCalledWith({
      where: { id: 'rt-1' },
      data: { revokedAt: expect.any(Date) },
    })
  })
})
