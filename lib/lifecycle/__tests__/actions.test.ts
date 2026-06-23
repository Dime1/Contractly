import { applyStatusTransition } from '../actions'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import type { ContractStatus } from '@prisma/client'

jest.mock('@/lib/auth/session')
jest.mock('@/lib/contracts/queries', () => ({
  assertCanEdit: jest.fn().mockResolvedValue(undefined),
}))
jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    workspace: { create: jest.fn() },
    contract: { findFirst: jest.fn(), update: jest.fn() },
    statusEvent: { create: jest.fn() },
    $transaction: jest.fn(),
  },
}))

const mockAuth = { getUser: jest.fn() }

beforeEach(() => {
  jest.mocked(createSupabaseServerClient).mockResolvedValue(
    { auth: mockAuth } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>
  )
  jest.mocked(prisma.$transaction).mockImplementation(async (ops: unknown) => {
    if (Array.isArray(ops)) return Promise.all(ops)
    return (ops as (tx: unknown) => Promise<unknown>)({})
  })
})

const mockMember = { id: 'wm-1', workspaceId: 'ws-1', userId: 'uid-1', role: 'MEMBER' as const, categoryScope: null, canApproveLegal: false, createdAt: new Date() }
const mockContract = { id: 'ct-1', status: 'DRAFT' as ContractStatus }

describe('applyStatusTransition', () => {
  it('returns error when not authenticated', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null } })
    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toEqual({ error: 'Not authenticated.' })
  })

  it('auto-provisions workspace when member not found, then checks contract', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1', email: 'test@example.com' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(null)
    jest.mocked(prisma.workspace.create).mockResolvedValue({ members: [mockMember] } as never)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(null)

    const result = await applyStatusTransition('ct-1', 'ACTIVE')

    expect(prisma.workspace.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ members: { create: { userId: 'uid-1', role: 'MEMBER' } } }),
      })
    )
    expect(result).toEqual({ error: 'Contract not found.' })
  })

  it('returns error when contract not found', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(null)
    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toEqual({ error: 'Contract not found.' })
  })

  it('returns error when transition is invalid', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue({ id: 'ct-1', status: 'ARCHIVED' as ContractStatus } as never)
    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toEqual({ error: 'Cannot transition from ARCHIVED to ACTIVE.' })
  })

  it('returns error when terminating without a note', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue({ id: 'ct-1', status: 'ACTIVE' as ContractStatus } as never)
    const result = await applyStatusTransition('ct-1', 'INACTIVE_TERMINATED')
    expect(result).toEqual({ error: 'Termination note is required.' })
  })

  it('updates contract status and creates StatusEvent on success', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract as never)
    jest.mocked(prisma.contract.update).mockResolvedValue({ ...mockContract, status: 'ACTIVE' as ContractStatus } as never)
    jest.mocked(prisma.statusEvent.create).mockResolvedValue({} as never)

    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toBeNull()
    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(prisma.contract.update).toHaveBeenCalledWith({
      where: { id: 'ct-1' },
      data: { status: 'ACTIVE' },
    })
    expect(prisma.statusEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        contractId: 'ct-1',
        fromStatus: 'DRAFT',
        toStatus: 'ACTIVE',
        triggeredBy: 'user',
        triggeredByUserId: 'uid-1',
        note: null,
      }),
    })
  })

  it('passes note to StatusEvent for INACTIVE_TERMINATED', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue({ id: 'ct-1', status: 'ACTIVE' as ContractStatus } as never)
    jest.mocked(prisma.contract.update).mockResolvedValue({} as never)
    jest.mocked(prisma.statusEvent.create).mockResolvedValue({} as never)

    await applyStatusTransition('ct-1', 'INACTIVE_TERMINATED', 'Vendor failed to deliver')
    expect(prisma.statusEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        toStatus: 'INACTIVE_TERMINATED',
        note: 'Vendor failed to deliver',
      }),
    })
  })

  it('returns error when Prisma throws', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract as never)
    jest.mocked(prisma.$transaction).mockRejectedValue(new Error('DB error'))

    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toEqual({ error: 'Failed to update contract status. Please try again.' })
  })

  it('returns error when user cannot edit contract', async () => {
    const { assertCanEdit } = await import('@/lib/contracts/queries')
    jest.mocked(assertCanEdit).mockRejectedValueOnce(new Error('Forbidden.'))
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember as never)
    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toEqual({ error: 'You do not have permission to update this contract.' })
  })
})
