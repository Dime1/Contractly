import { getSections, saveSections } from '../sections'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    contractSection: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}))

beforeEach(() => jest.clearAllMocks())

const mockSections = [
  { id: 's-1', contractId: 'ct-1', order: 1, name: 'Parties', content: 'A and B', updatedAt: new Date() },
  { id: 's-2', contractId: 'ct-1', order: 2, name: 'Term', content: '1 year', updatedAt: new Date() },
]

describe('getSections', () => {
  it('returns sections ordered by order field', async () => {
    jest.mocked(prisma.contractSection.findMany).mockResolvedValue(mockSections as never)
    const result = await getSections('ct-1')
    expect(result).toEqual(mockSections)
    expect(prisma.contractSection.findMany).toHaveBeenCalledWith({
      where: { contractId: 'ct-1' },
      orderBy: { order: 'asc' },
    })
  })

  it('returns empty array when no sections', async () => {
    jest.mocked(prisma.contractSection.findMany).mockResolvedValue([])
    const result = await getSections('ct-1')
    expect(result).toEqual([])
  })
})

describe('saveSections', () => {
  it('deletes existing then creates new sections in a transaction', async () => {
    jest.mocked(prisma.$transaction).mockImplementation(async (ops) => {
      for (const op of ops) await op
    })
    jest.mocked(prisma.contractSection.deleteMany).mockResolvedValue({ count: 2 } as never)
    jest.mocked(prisma.contractSection.createMany).mockResolvedValue({ count: 2 } as never)

    const newSections = [
      { order: 1, name: 'Parties', content: 'A and B' },
      { order: 2, name: 'Term', content: '2 years' },
    ]
    await saveSections('ct-1', newSections)

    expect(prisma.$transaction).toHaveBeenCalled()
  })
})
