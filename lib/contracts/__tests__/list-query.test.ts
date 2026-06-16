import { getContractList } from '../list-query'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: { contract: { findMany: jest.fn() } },
}))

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

beforeEach(() => jest.clearAllMocks())

describe('getContractList', () => {
  it('returns empty array when no contracts', async () => {
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    const result = await getContractList('ws-1')
    expect(result).toEqual([])
  })

  it('maps contract fields to ContractListItem', async () => {
    jest.mocked(prisma.contract.findMany).mockResolvedValue([baseContract] as never)
    const [item] = await getContractList('ws-1')
    expect(item).toMatchObject({
      id: 'ct-1',
      title: 'Service Agreement',
      status: 'ACTIVE',
      category: 'VENDOR_SUPPLIER',
      counterpartyName: 'Acme Corp',
      contractValueKobo: 500_000,
    })
  })

  it('returns null daysUntilExpiry when endDate is null', async () => {
    jest.mocked(prisma.contract.findMany).mockResolvedValue([baseContract] as never)
    const [item] = await getContractList('ws-1')
    expect(item.daysUntilExpiry).toBeNull()
    expect(item.endDate).toBeNull()
  })

  it('computes positive daysUntilExpiry for future endDate', async () => {
    const futureDate = new Date(Date.now() + 30 * 86_400_000)
    const contract = { ...baseContract, endDate: futureDate }
    jest.mocked(prisma.contract.findMany).mockResolvedValue([contract] as never)
    const [item] = await getContractList('ws-1')
    expect(item.daysUntilExpiry).toBeGreaterThan(28)
    expect(item.daysUntilExpiry).toBeLessThan(32)
    expect(item.endDate).toBe(futureDate.toISOString())
  })

  it('computes negative daysUntilExpiry for past endDate', async () => {
    const pastDate = new Date(Date.now() - 30 * 86_400_000)
    const contract = { ...baseContract, endDate: pastDate }
    jest.mocked(prisma.contract.findMany).mockResolvedValue([contract] as never)
    const [item] = await getContractList('ws-1')
    expect(item.daysUntilExpiry).toBeLessThan(-28)
    expect(item.daysUntilExpiry).toBeGreaterThan(-32)
  })

  it('passes workspaceId to findMany where clause', async () => {
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    await getContractList('ws-abc')
    expect(prisma.contract.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId: 'ws-abc' } })
    )
  })
})
