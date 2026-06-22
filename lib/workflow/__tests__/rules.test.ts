import { requiresLegalApproval, upsertWorkflowRule } from '../rules'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workflowRule: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  },
}))

beforeEach(() => jest.clearAllMocks())

describe('requiresLegalApproval', () => {
  it('returns false when no rule exists (default: no approval required)', async () => {
    jest.mocked(prisma.workflowRule.findUnique).mockResolvedValue(null)
    const result = await requiresLegalApproval('ws-1', 'NDA')
    expect(result).toBe(false)
  })

  it('returns true when rule requires approval', async () => {
    jest.mocked(prisma.workflowRule.findUnique).mockResolvedValue({
      id: 'wr-1',
      workspaceId: 'ws-1',
      category: 'NDA',
      requiresLegalApproval: true,
    } as never)
    const result = await requiresLegalApproval('ws-1', 'NDA')
    expect(result).toBe(true)
  })

  it('returns false when rule explicitly says false', async () => {
    jest.mocked(prisma.workflowRule.findUnique).mockResolvedValue({
      id: 'wr-1',
      workspaceId: 'ws-1',
      category: 'EMPLOYMENT',
      requiresLegalApproval: false,
    } as never)
    const result = await requiresLegalApproval('ws-1', 'EMPLOYMENT')
    expect(result).toBe(false)
  })

  it('queries by workspaceId and category', async () => {
    jest.mocked(prisma.workflowRule.findUnique).mockResolvedValue(null)
    await requiresLegalApproval('ws-abc', 'LOAN_FINANCING')
    expect(prisma.workflowRule.findUnique).toHaveBeenCalledWith({
      where: { workspaceId_category: { workspaceId: 'ws-abc', category: 'LOAN_FINANCING' } },
    })
  })
})

describe('upsertWorkflowRule', () => {
  it('calls prisma upsert with correct data', async () => {
    jest.mocked(prisma.workflowRule.upsert).mockResolvedValue({} as never)
    await upsertWorkflowRule('ws-1', 'NDA', true)
    expect(prisma.workflowRule.upsert).toHaveBeenCalledWith({
      where: { workspaceId_category: { workspaceId: 'ws-1', category: 'NDA' } },
      create: { workspaceId: 'ws-1', category: 'NDA', requiresLegalApproval: true },
      update: { requiresLegalApproval: true },
    })
  })
})
