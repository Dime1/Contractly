import { getContractListForMember } from '../list-query'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    contract: { findMany: jest.fn() },
  },
}))

beforeEach(() => jest.clearAllMocks())

const baseContract = {
  id: 'ct-1',
  title: 'Service Agreement',
  status: 'ACTIVE' as const,
  category: 'VENDOR_SUPPLIER' as const,
  contractValueKobo: 500_000,
  endDate: null,
  createdAt: new Date('2026-01-01'),
  counterparty: { name: 'Acme Corp' },
}

const adminMember = { id: 'wm-admin', role: 'ADMIN' as const, categoryScope: null }
const hrManager = { id: 'wm-hr', role: 'MANAGER' as const, categoryScope: 'EMPLOYMENT' as const }
const regularMember = { id: 'wm-mbr', role: 'MEMBER' as const, categoryScope: null }
const hrViewer = { id: 'wm-vwr', role: 'VIEWER' as const, categoryScope: 'EMPLOYMENT' as const }

describe('getContractListForMember', () => {
  it('returns empty array when member not found', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(null)
    const result = await getContractListForMember('wm-missing', 'ws-1')
    expect(result).toEqual([])
    expect(prisma.contract.findMany).not.toHaveBeenCalled()
  })

  it('ADMIN: queries with workspaceId only (no OR clause)', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    await getContractListForMember('wm-admin', 'ws-1')
    expect(prisma.contract.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId: 'ws-1' } })
    )
  })

  it('MANAGER: queries with category OR ownerId OR participants', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(hrManager as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    await getContractListForMember('wm-hr', 'ws-1')
    expect(prisma.contract.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: 'ws-1',
          OR: [
            { category: 'EMPLOYMENT' },
            { ownerId: 'wm-hr' },
            { participants: { some: { memberId: 'wm-hr' } } },
          ],
        },
      })
    )
  })

  it('MEMBER: queries with ownerId OR participants only', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(regularMember as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    await getContractListForMember('wm-mbr', 'ws-1')
    expect(prisma.contract.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: 'ws-1',
          OR: [
            { ownerId: 'wm-mbr' },
            { participants: { some: { memberId: 'wm-mbr' } } },
          ],
        },
      })
    )
  })

  it('VIEWER: queries with category OR participants', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(hrViewer as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    await getContractListForMember('wm-vwr', 'ws-1')
    expect(prisma.contract.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: 'ws-1',
          OR: [
            { category: 'EMPLOYMENT' },
            { participants: { some: { memberId: 'wm-vwr' } } },
          ],
        },
      })
    )
  })

  it('maps contract fields to ContractListItem', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue([baseContract] as never)
    const [item] = await getContractListForMember('wm-admin', 'ws-1')
    expect(item).toMatchObject({
      id: 'ct-1',
      title: 'Service Agreement',
      status: 'ACTIVE',
      category: 'VENDOR_SUPPLIER',
      counterpartyName: 'Acme Corp',
      contractValueKobo: 500_000,
      endDate: null,
    })
  })

  it('computes daysUntilExpiry for future endDate', async () => {
    const futureDate = new Date(Date.now() + 30 * 86_400_000)
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue(
      [{ ...baseContract, endDate: futureDate }] as never
    )
    const [item] = await getContractListForMember('wm-admin', 'ws-1')
    expect(item.daysUntilExpiry).toBeGreaterThan(28)
    expect(item.daysUntilExpiry).toBeLessThan(32)
  })
})
