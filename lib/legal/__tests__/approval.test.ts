import { submitForLegalReview, approveLegalReview, requestOverride, reviewOverride } from '../approval'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    contract: { update: jest.fn(), findUnique: jest.fn() },
    legalOverrideRequest: { create: jest.fn(), update: jest.fn() },
  },
}))

beforeEach(() => jest.clearAllMocks())

describe('submitForLegalReview', () => {
  it('sets legalApprovalStatus to PENDING and assigns approver', async () => {
    jest.mocked(prisma.contract.update).mockResolvedValue({} as never)
    await submitForLegalReview('ct-1', 'member-1')
    expect(prisma.contract.update).toHaveBeenCalledWith({
      where: { id: 'ct-1' },
      data: { legalApprovalStatus: 'PENDING', legalApproverId: 'member-1' },
    })
  })
})

describe('approveLegalReview', () => {
  it('sets legalApprovalStatus to APPROVED and records timestamp', async () => {
    jest.mocked(prisma.contract.update).mockResolvedValue({} as never)
    await approveLegalReview('ct-1')
    expect(prisma.contract.update).toHaveBeenCalledWith({
      where: { id: 'ct-1' },
      data: {
        legalApprovalStatus: 'APPROVED',
        legalApprovedAt: expect.any(Date),
      },
    })
  })
})

describe('requestOverride', () => {
  it('creates a LegalOverrideRequest record', async () => {
    jest.mocked(prisma.legalOverrideRequest.create).mockResolvedValue({ id: 'lor-1' } as never)
    await requestOverride('ct-1', 'member-1', 'Simple NDA, no legal risk.')
    expect(prisma.legalOverrideRequest.create).toHaveBeenCalledWith({
      data: {
        contractId: 'ct-1',
        requestedById: 'member-1',
        reason: 'Simple NDA, no legal risk.',
        status: 'PENDING',
      },
    })
  })
})

describe('reviewOverride', () => {
  it('approves override and sets contract to APPROVED', async () => {
    jest.mocked(prisma.legalOverrideRequest.update).mockResolvedValue({} as never)
    jest.mocked(prisma.contract.update).mockResolvedValue({} as never)
    await reviewOverride('lor-1', 'ct-1', 'reviewer-1', true)
    expect(prisma.legalOverrideRequest.update).toHaveBeenCalledWith({
      where: { id: 'lor-1' },
      data: { status: 'APPROVED', reviewedById: 'reviewer-1', reviewedAt: expect.any(Date) },
    })
    expect(prisma.contract.update).toHaveBeenCalledWith({
      where: { id: 'ct-1' },
      data: { legalApprovalStatus: 'APPROVED', legalApprovedAt: expect.any(Date) },
    })
  })

  it('denies override without changing contract status', async () => {
    jest.mocked(prisma.legalOverrideRequest.update).mockResolvedValue({} as never)
    await reviewOverride('lor-1', 'ct-1', 'reviewer-1', false)
    expect(prisma.legalOverrideRequest.update).toHaveBeenCalledWith({
      where: { id: 'lor-1' },
      data: { status: 'DENIED', reviewedById: 'reviewer-1', reviewedAt: expect.any(Date) },
    })
    expect(prisma.contract.update).not.toHaveBeenCalled()
  })
})
