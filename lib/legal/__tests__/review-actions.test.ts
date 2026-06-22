import { generateReviewLink, revokeReviewLink, inviteLegalMember } from '../review-actions'
import { prisma } from '@/lib/db/client'
import { createSupabaseServerClient } from '@/lib/auth/session'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    contract: { findUnique: jest.fn(), update: jest.fn() },
    workspace: { findUnique: jest.fn() },
  },
}))
jest.mock('@/lib/auth/session')
jest.mock('@/lib/legal/review-tokens', () => ({
  generateReviewToken: jest.fn().mockResolvedValue({ id: 'rt-1', token: 'tok-abc' }),
  validateReviewToken: jest.fn(),
  useReviewToken: jest.fn(),
  revokeReviewToken: jest.fn(),
}))
jest.mock('@/lib/workspace/invitations', () => ({
  createInvitation: jest.fn().mockResolvedValue({ id: 'inv-1', token: 'inv-tok' }),
}))
jest.mock('@/lib/email/external-review-notifications', () => ({
  sendReviewLinkEmail: jest.fn(),
  sendContractApprovedByExternalEmail: jest.fn(),
  sendWorkspaceInvitationEmail: jest.fn(),
}))

const mockMember = { id: 'member-1', workspaceId: 'ws-1', userId: 'user-1', role: 'admin', canApproveLegal: false }
const mockContract = { id: 'ct-1', title: 'NDA Test', workspaceId: 'ws-1', legalApprovalStatus: 'PENDING', ownerId: 'member-1' }

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createSupabaseServerClient).mockResolvedValue({
    auth: { getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-1', email: 'user@test.com' } } }) },
  } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>)
  jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember as never)
  jest.mocked(prisma.contract.findUnique).mockResolvedValue(mockContract as never)
  jest.mocked(prisma.workspace.findUnique).mockResolvedValue({ id: 'ws-1', name: 'Acme Ltd' } as never)
  process.env.NEXT_PUBLIC_APP_URL = 'https://app.contractly.test'
})

describe('generateReviewLink', () => {
  it('returns a review URL containing the token', async () => {
    const result = await generateReviewLink('ct-1')
    expect(result).toHaveProperty('url')
    expect((result as { url: string }).url).toContain('tok-abc')
  })

  it('returns error when not authenticated', async () => {
    jest.mocked(createSupabaseServerClient).mockResolvedValue({
      auth: { getUser: jest.fn().mockResolvedValue({ data: { user: null } }) },
    } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>)
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(null)
    const result = await generateReviewLink('ct-1')
    expect(result).toHaveProperty('error')
  })
})

describe('revokeReviewLink', () => {
  it('calls revokeReviewToken and returns null', async () => {
    const { revokeReviewToken } = await import('@/lib/legal/review-tokens')
    const result = await revokeReviewLink('rt-1', 'ct-1')
    expect(revokeReviewToken).toHaveBeenCalledWith('rt-1')
    expect(result).toBeNull()
  })
})

describe('inviteLegalMember', () => {
  it('calls createInvitation and returns null', async () => {
    const { createInvitation } = await import('@/lib/workspace/invitations')
    const result = await inviteLegalMember('ct-1', 'lawyer@firm.com')
    expect(createInvitation).toHaveBeenCalledWith('ws-1', 'lawyer@firm.com', 'member-1')
    expect(result).toBeNull()
  })
})
