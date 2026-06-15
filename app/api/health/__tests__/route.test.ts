import { GET } from '../route'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    $queryRaw: jest.fn().mockResolvedValue([{ result: 1 }]),
  },
}))

describe('GET /api/health', () => {
  it('returns 200 with status ok when DB is reachable', async () => {
    const response = await GET()
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body).toEqual({ status: 'ok' })
  })

  it('returns 503 when DB throws', async () => {
    const { prisma } = jest.requireMock('@/lib/db/client')
    ;(prisma.$queryRaw as jest.Mock).mockRejectedValueOnce(
      new Error('Connection refused')
    )
    const response = await GET()
    expect(response.status).toBe(503)
    const body = await response.json()
    expect(body).toEqual({ status: 'error', message: 'database unavailable' })
  })
})
