import { sendForSignature } from '../signature-actions'
import { prisma } from '@/lib/db/client'
import { createSupabaseServerClient } from '@/lib/auth/session'
import type { Contract, WorkspaceMember, ContractSection, Counterparty, StatusEvent } from '@prisma/client'

jest.mock('@/lib/contracts/queries', () => ({
  assertCanEdit: jest.fn().mockResolvedValue(undefined),
}))
jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    contract: { findUnique: jest.fn(), update: jest.fn() },
    statusEvent: { create: jest.fn() },
    contractSection: { findMany: jest.fn() },
    counterparty: { findUnique: jest.fn() },
  },
}))
jest.mock('@/lib/auth/session')
jest.mock('@/lib/esign/docuseal', () => ({
  uploadPdfTemplate: jest.fn().mockResolvedValue(42),
  createSubmission: jest.fn().mockResolvedValue({ submissionId: 99 }),
}))
jest.mock('@react-pdf/renderer', () => ({
  renderToBuffer: jest.fn().mockResolvedValue(Buffer.from('pdf')),
}))
jest.mock('@/lib/pdf/contract-pdf', () => ({
  ContractPdf: () => null,
}))

const mockMember = {
  id: 'member-1', workspaceId: 'ws-1', userId: 'user-1', role: 'admin', canApproveLegal: false,
} as unknown as WorkspaceMember

const mockContract = {
  id: 'ct-1', title: 'NDA Test', workspaceId: 'ws-1', status: 'DRAFT',
  category: 'NDA', counterpartyId: 'cp-1', legalApprovalStatus: 'NOT_REQUIRED',
  legalApprovedAt: null, createdAt: new Date(), docusealSubmissionId: null,
} as unknown as Contract

const mockSections = [
  { id: 's-1', order: 1, name: 'Terms', content: 'Terms...', contractId: 'ct-1', updatedAt: new Date() },
] as unknown as ContractSection[]

const mockCounterparty = {
  id: 'cp-1', name: 'Acme Ltd', contactInfo: 'acme@example.com', role: 'CLIENT', workspaceId: 'ws-1',
} as unknown as Counterparty

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createSupabaseServerClient).mockResolvedValue({
    auth: {
      getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-1', email: 'owner@test.com' } } }),
    },
  } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>)
  jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
  jest.mocked(prisma.contract.findUnique).mockResolvedValue(mockContract)
  jest.mocked(prisma.contractSection.findMany).mockResolvedValue(mockSections)
  jest.mocked(prisma.counterparty.findUnique).mockResolvedValue(mockCounterparty)
  jest.mocked(prisma.contract.update).mockResolvedValue({} as unknown as Contract)
  jest.mocked(prisma.statusEvent.create).mockResolvedValue({} as unknown as StatusEvent)
  process.env.NEXT_PUBLIC_APP_URL = 'https://app.contractly.test'
})

describe('sendForSignature', () => {
  it('returns error when not authenticated', async () => {
    jest.mocked(createSupabaseServerClient).mockResolvedValue({
      auth: { getUser: jest.fn().mockResolvedValue({ data: { user: null } }) },
    } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>)
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(null)
    const result = await sendForSignature('ct-1', 'signer@example.com', 'Jane Doe')
    expect(result).toHaveProperty('error')
  })

  it('returns error when contract not found', async () => {
    jest.mocked(prisma.contract.findUnique).mockResolvedValue(null)
    const result = await sendForSignature('bad-id', 'signer@example.com', 'Jane Doe')
    expect(result).toHaveProperty('error')
  })

  it('returns error when transition is not allowed', async () => {
    jest.mocked(prisma.contract.findUnique).mockResolvedValue({
      ...mockContract, status: 'ACTIVE',
    } as unknown as Contract)
    const result = await sendForSignature('ct-1', 'signer@example.com', 'Jane Doe')
    expect(result).toHaveProperty('error')
  })

  it('uploads PDF, creates submission, updates contract and status event', async () => {
    const { uploadPdfTemplate, createSubmission } = await import('@/lib/esign/docuseal')
    const result = await sendForSignature('ct-1', 'signer@example.com', 'Jane Doe')
    expect(uploadPdfTemplate).toHaveBeenCalled()
    expect(createSubmission).toHaveBeenCalledWith(42, { email: 'signer@example.com', name: 'Jane Doe' })
    expect(prisma.contract.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ docusealSubmissionId: 99, status: 'PENDING_SIGNATURE' }),
      })
    )
    expect(prisma.statusEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ toStatus: 'PENDING_SIGNATURE', triggeredBy: 'user' }),
      })
    )
    expect(result).toBeNull()
  })

  it('returns error when user cannot edit contract', async () => {
    const { assertCanEdit } = await import('@/lib/contracts/queries')
    jest.mocked(assertCanEdit).mockRejectedValueOnce(new Error('Forbidden.'))
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(
      { id: 'wm-1', workspaceId: 'ws-1', userId: 'uid-1' } as never
    )
    const result = await sendForSignature('ct-1', 'signer@example.com', 'Signer Name')
    expect(result).toEqual({ error: 'You do not have permission to update this contract.' })
  })
})
