import { createContract } from './actions'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import type { ContractCategory, RenewalType, CounterpartyRole } from '@prisma/client'

jest.mock('@/lib/auth/session')
jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    workspace: { create: jest.fn() },
    counterparty: { create: jest.fn() },
    contract: { create: jest.fn() },
  },
}))
jest.mock('next/navigation', () => ({
  redirect: jest.fn().mockImplementation((url: string) => {
    throw new Error(`REDIRECT:${url}`)
  }),
}))

const mockAuth = { getUser: jest.fn() }

beforeEach(() => {
  jest.mocked(createSupabaseServerClient).mockResolvedValue(
    { auth: mockAuth } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>
  )
})

function makeFormData(fields: Record<string, string>): FormData {
  const fd = new FormData()
  Object.entries(fields).forEach(([k, v]) => fd.set(k, v))
  return fd
}

const validFormData = {
  title: 'Vendor Agreement',
  category: 'VENDOR_SUPPLIER' as ContractCategory,
  counterparty_name: 'Acme Ltd',
  counterparty_role: 'VENDOR' as CounterpartyRole,
  counterparty_contact: '',
  effective_date: '2026-01-01',
  end_date: '2027-01-01',
  term_length_months: '',
  renewal_type: 'MANUAL' as RenewalType,
  notice_period_days: '30',
  contract_value: '500000',
}

const mockMember = {
  id: 'wm-1',
  workspaceId: 'ws-1',
  userId: 'uid-1',
  role: 'MEMBER' as const,
  categoryScope: null,
  canApproveLegal: false,
  createdAt: new Date(),
}

const mockContract = {
  id: 'ct-1',
  workspaceId: 'ws-1',
  title: 'Vendor Agreement',
  category: 'VENDOR_SUPPLIER' as ContractCategory,
  counterpartyId: 'cp-1',
  status: 'DRAFT' as const,
  effectiveDate: new Date('2026-01-01'),
  endDate: new Date('2027-01-01'),
  termLengthMonths: null,
  renewalType: 'MANUAL' as RenewalType,
  noticePeriodDays: 30,
  contractValueKobo: 50000000,
  fileUrl: null,
  ownerId: 'wm-1',
  createdAt: new Date(),
  updatedAt: new Date(),
}

describe('createContract', () => {
  it('returns error when user is not authenticated', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null } })
    const result = await createContract(null, makeFormData(validFormData))
    expect(result).toEqual({ error: 'Not authenticated.' })
  })

  it('auto-provisions workspace when member not found, then creates contract', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1', email: 'test@example.com' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(null)
    jest.mocked(prisma.workspace.create).mockResolvedValue({ members: [mockMember] } as never)
    jest.mocked(prisma.counterparty.create).mockResolvedValue({
      id: 'cp-1', workspaceId: 'ws-1', name: 'Acme Ltd', role: 'VENDOR' as CounterpartyRole, contactInfo: null,
    })
    jest.mocked(prisma.contract.create).mockResolvedValue(mockContract)

    await expect(
      createContract(null, makeFormData(validFormData))
    ).rejects.toThrow('REDIRECT:/contracts/ct-1')

    expect(prisma.workspace.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ members: { create: { userId: 'uid-1', role: 'MEMBER' } } }),
      })
    )
  })

  it('creates contract with counterparty and status event then redirects', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.counterparty.create).mockResolvedValue({
      id: 'cp-1',
      workspaceId: 'ws-1',
      name: 'Acme Ltd',
      role: 'VENDOR' as CounterpartyRole,
      contactInfo: null,
    })
    jest.mocked(prisma.contract.create).mockResolvedValue(mockContract)

    await expect(
      createContract(null, makeFormData(validFormData))
    ).rejects.toThrow('REDIRECT:/contracts/ct-1')

    expect(prisma.counterparty.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: 'ws-1',
        name: 'Acme Ltd',
        role: 'VENDOR',
        contactInfo: null,
      }),
    })

    expect(prisma.contract.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: 'ws-1',
        title: 'Vendor Agreement',
        category: 'VENDOR_SUPPLIER',
        counterpartyId: 'cp-1',
        renewalType: 'MANUAL',
        noticePeriodDays: 30,
        contractValueKobo: 50000000,
        ownerId: 'wm-1',
        statusEvents: {
          create: expect.objectContaining({
            toStatus: 'DRAFT',
            triggeredBy: 'user',
            triggeredByUserId: 'uid-1',
          }),
        },
      }),
    })
  })

  it('converts contract value from NGN to kobo', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.counterparty.create).mockResolvedValue({
      id: 'cp-1',
      workspaceId: 'ws-1',
      name: 'Acme Ltd',
      role: 'VENDOR' as CounterpartyRole,
      contactInfo: null,
    })
    jest.mocked(prisma.contract.create).mockResolvedValue(mockContract)

    await expect(
      createContract(null, makeFormData({ ...validFormData, contract_value: '1000' }))
    ).rejects.toThrow('REDIRECT:/contracts/ct-1')

    expect(prisma.contract.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ contractValueKobo: 100000 }),
      })
    )
  })

  it('returns error when Prisma throws', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.counterparty.create).mockRejectedValue(new Error('DB error'))

    const result = await createContract(null, makeFormData(validFormData))
    expect(result).toEqual({ error: 'Failed to create contract. Please try again.' })
  })
})
