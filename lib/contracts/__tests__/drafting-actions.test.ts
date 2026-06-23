import {
  createContractFromTemplate,
  createContractAiDraft,
  saveDraftSections,
  submitContractForReview,
} from '../drafting-actions'
import { prisma } from '@/lib/db/client'
import { createSupabaseServerClient } from '@/lib/auth/session'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    counterparty: { create: jest.fn() },
    contract: { create: jest.fn(), update: jest.fn(), findUnique: jest.fn() },
    contractSection: { deleteMany: jest.fn(), createMany: jest.fn() },
    $transaction: jest.fn(),
  },
}))
jest.mock('@/lib/auth/session')
jest.mock('next/navigation', () => ({ redirect: jest.fn((url: string) => { throw new Error(`REDIRECT:${url}`) }) }))
jest.mock('@/lib/contracts/sections', () => ({
  getSectionsFromTemplate: jest.fn().mockResolvedValue([
    { order: 1, name: 'Parties', content: 'placeholder' },
  ]),
  saveSections: jest.fn(),
}))
jest.mock('@/lib/ai/generate-contract', () => ({
  generateContractSections: jest.fn().mockResolvedValue([
    { order: 1, name: 'Parties', content: 'ai generated' },
  ]),
  improveSection: jest.fn(),
}))
jest.mock('@/lib/workflow/rules', () => ({
  requiresLegalApproval: jest.fn().mockResolvedValue(false),
}))
jest.mock('@/lib/legal/approval', () => ({
  submitForLegalReview: jest.fn(),
  autoApprove: jest.fn(),
  requestOverride: jest.fn(),
}))
jest.mock('@/lib/contracts/queries', () => ({
  assertCanEdit: jest.fn().mockResolvedValue(undefined),
}))

const mockMember = { id: 'member-1', workspaceId: 'ws-1', userId: 'user-1', role: 'admin', canApproveLegal: false }
const mockContract = { id: 'ct-1', title: 'Test', workspaceId: 'ws-1', legalApprovalStatus: 'NOT_REQUIRED' }

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createSupabaseServerClient).mockResolvedValue({
    auth: { getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-1', email: 'test@test.com' } } }) },
  } as never)
  jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember as never)
  jest.mocked(prisma.counterparty.create).mockResolvedValue({ id: 'cp-1' } as never)
  jest.mocked(prisma.contract.create).mockResolvedValue(mockContract as never)
  jest.mocked(prisma.$transaction).mockImplementation(async (ops) => {
    for (const op of ops) await op
  })
})

describe('createContractFromTemplate', () => {
  it('creates contract and redirects to section editor', async () => {
    const formData = new FormData()
    formData.set('title', 'NDA Test')
    formData.set('category', 'NDA')
    formData.set('counterparty_name', 'Acme')
    formData.set('counterparty_role', 'CLIENT')
    formData.set('effective_date', '2026-07-01')
    formData.set('renewal_type', 'ONE_TIME')

    await expect(createContractFromTemplate(null, formData)).rejects.toThrow('REDIRECT:/contracts/ct-1/edit')
  })
})

describe('saveDraftSections', () => {
  it('calls saveSections with parsed section data', async () => {
    const { saveSections } = await import('@/lib/contracts/sections')
    const formData = new FormData()
    formData.set('sections', JSON.stringify([{ order: 1, name: 'Parties', content: 'A and B' }]))

    await saveDraftSections('ct-1', formData)
    expect(saveSections).toHaveBeenCalledWith('ct-1', [{ order: 1, name: 'Parties', content: 'A and B' }])
  })
})
