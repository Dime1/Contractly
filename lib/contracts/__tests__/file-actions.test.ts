import { attachContractFile } from '../file-actions'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { uploadContractFile } from '@/lib/storage/contract-files'

jest.mock('@/lib/auth/session')
jest.mock('@/lib/contracts/queries', () => ({
  assertCanEdit: jest.fn().mockResolvedValue(undefined),
}))
jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    contract: { findFirst: jest.fn(), update: jest.fn() },
  },
}))
jest.mock('@/lib/storage/contract-files')

const mockAuth = { getUser: jest.fn() }

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createSupabaseServerClient).mockResolvedValue(
    { auth: mockAuth } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>
  )
})

const mockMember = { id: 'wm-1', workspaceId: 'ws-1', userId: 'uid-1', role: 'MEMBER' as const, categoryScope: null, canApproveLegal: false, createdAt: new Date() }
const mockContract = { id: 'ct-1', workspaceId: 'ws-1' }

function makeFormData(fileSize = 1024, contractId = 'ct-1'): FormData {
  const fd = new FormData()
  fd.set('contract_id', contractId)
  fd.set('contract_file', new File([new Uint8Array(fileSize)], 'contract.pdf', { type: 'application/pdf' }))
  return fd
}

describe('attachContractFile', () => {
  it('returns error when not authenticated', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null } })
    const result = await attachContractFile(null, makeFormData())
    expect(result).toEqual({ error: 'Not authenticated.' })
  })

  it('returns error when no file provided', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract as never)
    const fd = new FormData()
    fd.set('contract_id', 'ct-1')
    fd.set('contract_file', new File([], 'empty.pdf', { type: 'application/pdf' }))
    const result = await attachContractFile(null, fd)
    expect(result).toEqual({ error: 'No file selected.' })
  })

  it('returns error for disallowed file type', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    const fd = new FormData()
    fd.set('contract_id', 'ct-1')
    fd.set('contract_file', new File([new Uint8Array(1024)], 'malware.exe', { type: 'application/x-msdownload' }))
    const result = await attachContractFile(null, fd)
    expect(result).toEqual({ error: 'Only PDF or Word documents allowed.' })
  })

  it('returns error when file exceeds 10MB', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract as never)
    const result = await attachContractFile(null, makeFormData(11 * 1024 * 1024))
    expect(result).toEqual({ error: 'File must be under 10MB.' })
  })

  it('returns error when contract not found', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(null)
    const result = await attachContractFile(null, makeFormData())
    expect(result).toEqual({ error: 'Contract not found.' })
  })

  it('updates contract fileUrl and returns null on success', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract as never)
    jest.mocked(uploadContractFile).mockResolvedValue('https://example.com/file.pdf')
    jest.mocked(prisma.contract.update).mockResolvedValue({} as never)

    const result = await attachContractFile(null, makeFormData())
    expect(result).toBeNull()
    expect(uploadContractFile).toHaveBeenCalledWith('ws-1', 'ct-1', expect.any(File))
    expect(prisma.contract.update).toHaveBeenCalledWith({
      where: { id: 'ct-1' },
      data: { fileUrl: 'https://example.com/file.pdf' },
    })
  })

  it('returns error when upload throws', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract as never)
    jest.mocked(uploadContractFile).mockRejectedValue(new Error('bucket not found'))

    const result = await attachContractFile(null, makeFormData())
    expect(result).toEqual({ error: 'Failed to upload file. Please try again.' })
  })

  it('returns error when contract_id is missing', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    const fd = new FormData()
    fd.set('contract_file', new File([new Uint8Array(1024)], 'contract.pdf', { type: 'application/pdf' }))
    const result = await attachContractFile(null, fd)
    expect(result).toEqual({ error: 'Contract ID required.' })
  })

  it('calls contract findFirst with the member workspaceId for scoping', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(null)
    await attachContractFile(null, makeFormData())
    expect(prisma.contract.findFirst).toHaveBeenCalledWith({
      where: { id: 'ct-1', workspaceId: 'ws-1' },
    })
  })

  it('returns error when user cannot edit contract', async () => {
    const { assertCanEdit } = await import('@/lib/contracts/queries')
    jest.mocked(assertCanEdit).mockRejectedValueOnce(new Error('Forbidden.'))
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember as never)
    const result = await attachContractFile(null, makeFormData())
    expect(result).toEqual({ error: 'You do not have permission to update this contract.' })
  })
})
