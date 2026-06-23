import { inviteMemberAction, updateMemberRoleAction, addParticipantAction, removeParticipantAction } from '../actions'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import * as invitations from '@/lib/workspace/invitations'

jest.mock('@/lib/auth/session')
jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn(), update: jest.fn() },
    contractParticipant: { create: jest.fn(), delete: jest.fn(), findFirst: jest.fn() },
    contract: { findFirst: jest.fn() },
  },
}))
jest.mock('@/lib/workspace/invitations', () => ({
  createInvitation: jest.fn(),
}))

const mockAuth = { getUser: jest.fn() }
beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createSupabaseServerClient).mockResolvedValue(
    { auth: mockAuth } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>
  )
})

const adminMember = {
  id: 'wm-admin', workspaceId: 'ws-1', userId: 'uid-admin',
  role: 'ADMIN' as const, categoryScope: null, canApproveLegal: false, createdAt: new Date(),
}
const hrManager = {
  id: 'wm-hr', workspaceId: 'ws-1', userId: 'uid-hr',
  role: 'MANAGER' as const, categoryScope: 'EMPLOYMENT' as const, canApproveLegal: false, createdAt: new Date(),
}

describe('inviteMemberAction', () => {
  it('returns error when not authenticated', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null } })
    const result = await inviteMemberAction('test@example.com', 'MEMBER', null)
    expect(result).toEqual({ error: 'Not authenticated.' })
  })

  it('returns error when actor cannot manage the target role', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-hr' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(hrManager as never)
    // Manager trying to invite a Manager (not allowed)
    const result = await inviteMemberAction('mgr@example.com', 'MANAGER', 'EMPLOYMENT')
    expect(result).toEqual({ error: 'You do not have permission to invite this role.' })
  })

  it('Admin can invite a Manager to any category', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-admin' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(invitations.createInvitation).mockResolvedValue({} as never)
    const result = await inviteMemberAction('mgr@example.com', 'MANAGER', 'EMPLOYMENT')
    expect(result).toBeNull()
    expect(invitations.createInvitation).toHaveBeenCalledWith(
      'ws-1', 'mgr@example.com', 'wm-admin',
      expect.objectContaining({ role: 'MANAGER', categoryScope: 'EMPLOYMENT' })
    )
  })

  it('Manager can invite MEMBER to their own category', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-hr' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(hrManager as never)
    jest.mocked(invitations.createInvitation).mockResolvedValue({} as never)
    const result = await inviteMemberAction('mbr@example.com', 'MEMBER', 'EMPLOYMENT')
    expect(result).toBeNull()
  })
})

describe('updateMemberRoleAction', () => {
  it('returns error when not admin', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-hr' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(hrManager as never)
    const result = await updateMemberRoleAction('wm-target', 'MANAGER', 'EMPLOYMENT')
    expect(result).toEqual({ error: 'Only Admins can change roles.' })
  })

  it('Admin can update member role and categoryScope', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-admin' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.workspaceMember.update).mockResolvedValue({} as never)
    const result = await updateMemberRoleAction('wm-target', 'MANAGER', 'EMPLOYMENT')
    expect(result).toBeNull()
    expect(prisma.workspaceMember.update).toHaveBeenCalledWith({
      where: { id: 'wm-target', workspaceId: 'ws-1' },
      data: { role: 'MANAGER', categoryScope: 'EMPLOYMENT' },
    })
  })
})

describe('addParticipantAction', () => {
  it('returns error when not authenticated', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null } })
    const result = await addParticipantAction('ct-1', 'wm-target', 'ASSIGNEE')
    expect(result).toEqual({ error: 'Not authenticated.' })
  })

  it('creates ContractParticipant when authorized', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-admin' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue({
      id: 'ct-1', ownerId: 'wm-admin', category: 'EMPLOYMENT'
    } as never)
    jest.mocked(prisma.contractParticipant.create).mockResolvedValue({} as never)
    const result = await addParticipantAction('ct-1', 'wm-target', 'ASSIGNEE')
    expect(result).toBeNull()
    expect(prisma.contractParticipant.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        contractId: 'ct-1',
        memberId: 'wm-target',
        accessLevel: 'ASSIGNEE',
        addedById: 'wm-admin',
      }),
    })
  })
})

describe('removeParticipantAction', () => {
  it('removes participant when authorized', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-admin' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.contractParticipant.findFirst).mockResolvedValue({
      id: 'part-1',
      contract: { id: 'ct-1', ownerId: 'wm-admin', category: 'EMPLOYMENT', workspaceId: 'ws-1' },
    } as never)
    jest.mocked(prisma.contractParticipant.delete).mockResolvedValue({} as never)
    const result = await removeParticipantAction('part-1')
    expect(result).toBeNull()
    expect(prisma.contractParticipant.delete).toHaveBeenCalledWith({ where: { id: 'part-1' } })
  })
})
