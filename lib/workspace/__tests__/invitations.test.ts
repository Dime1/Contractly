import { createInvitation, validateInvitation, acceptInvitation, getPendingInvitations } from '../invitations'
import { prisma } from '@/lib/db/client'
import type { WorkspaceInvitation, WorkspaceMember } from '@prisma/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceInvitation: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    workspaceMember: { create: jest.fn() },
  },
}))

beforeEach(() => jest.clearAllMocks())

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
const pastDate = new Date(Date.now() - 1000)

const mockInvitation: WorkspaceInvitation = {
  id: 'inv-1', workspaceId: 'ws-1', email: 'user@example.com',
  role: 'MEMBER', categoryScope: null, canApproveLegal: false,
  token: 'inv-tok-abc', invitedById: 'member-1', acceptedAt: null,
  expiresAt: futureDate, createdAt: new Date(),
}

describe('createInvitation', () => {
  it('creates invitation with 7-day expiry and default role MEMBER', async () => {
    jest.mocked(prisma.workspaceInvitation.create).mockResolvedValue(mockInvitation as unknown as WorkspaceInvitation)
    await createInvitation('ws-1', 'user@example.com', 'member-1')
    const call = jest.mocked(prisma.workspaceInvitation.create).mock.calls[0][0]
    expect(call.data).toMatchObject({
      workspaceId: 'ws-1',
      email: 'user@example.com',
      invitedById: 'member-1',
      role: 'MEMBER',
      categoryScope: null,
    })
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000
    expect((call.data as { expiresAt: Date }).expiresAt.getTime()).toBeGreaterThan(Date.now() + sevenDaysMs - 5000)
  })

  it('creates invitation with specified role and categoryScope', async () => {
    jest.mocked(prisma.workspaceInvitation.create).mockResolvedValue(mockInvitation as unknown as WorkspaceInvitation)
    await createInvitation('ws-1', 'mgr@example.com', 'member-1', {
      role: 'MANAGER',
      categoryScope: 'EMPLOYMENT',
    })
    const call = jest.mocked(prisma.workspaceInvitation.create).mock.calls[0][0]
    expect(call.data).toMatchObject({ role: 'MANAGER', categoryScope: 'EMPLOYMENT' })
  })
})

describe('validateInvitation', () => {
  it('returns valid invitation', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue(mockInvitation as unknown as WorkspaceInvitation)
    const result = await validateInvitation('inv-tok-abc')
    expect(result).toEqual({ valid: true, invitation: mockInvitation })
  })

  it('returns invalid when not found', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue(null)
    expect(await validateInvitation('bad')).toEqual({ valid: false, reason: 'not_found' })
  })

  it('returns invalid when expired', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue({ ...mockInvitation, expiresAt: pastDate } as unknown as WorkspaceInvitation)
    expect(await validateInvitation('inv-tok-abc')).toEqual({ valid: false, reason: 'expired' })
  })

  it('returns invalid when already accepted', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue({ ...mockInvitation, acceptedAt: new Date() } as unknown as WorkspaceInvitation)
    expect(await validateInvitation('inv-tok-abc')).toEqual({ valid: false, reason: 'accepted' })
  })
})

describe('acceptInvitation', () => {
  it('creates WorkspaceMember with role+categoryScope from invitation and marks accepted', async () => {
    jest.mocked(prisma.workspaceMember.create).mockResolvedValue({} as unknown as WorkspaceMember)
    jest.mocked(prisma.workspaceInvitation.update).mockResolvedValue({} as unknown as WorkspaceInvitation)
    await acceptInvitation('inv-1', 'ws-1', 'user-99', {
      canApproveLegal: false,
      role: 'MANAGER',
      categoryScope: 'EMPLOYMENT',
    })
    expect(prisma.workspaceMember.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: 'ws-1',
        userId: 'user-99',
        role: 'MANAGER',
        categoryScope: 'EMPLOYMENT',
      }),
    })
    expect(prisma.workspaceInvitation.update).toHaveBeenCalledWith({
      where: { id: 'inv-1' },
      data: { acceptedAt: expect.any(Date) },
    })
  })
})

describe('getPendingInvitations', () => {
  it('returns non-expired, non-accepted invitations', async () => {
    jest.mocked(prisma.workspaceInvitation.findMany).mockResolvedValue([mockInvitation] as unknown as WorkspaceInvitation[])
    const result = await getPendingInvitations('ws-1')
    expect(prisma.workspaceInvitation.findMany).toHaveBeenCalledWith({
      where: { workspaceId: 'ws-1', acceptedAt: null, expiresAt: { gt: expect.any(Date) } },
      orderBy: { createdAt: 'desc' },
    })
    expect(result).toHaveLength(1)
  })
})
