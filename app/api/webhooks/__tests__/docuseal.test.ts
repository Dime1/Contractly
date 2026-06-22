import { POST } from '../docuseal/route'
import { prisma } from '@/lib/db/client'
import { createHmac } from 'crypto'
import type { Contract, StatusEvent } from '@prisma/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    contract: { findFirst: jest.fn(), update: jest.fn() },
    statusEvent: { create: jest.fn() },
  },
}))

const SECRET = 'test-webhook-secret'
process.env.DOCUSEAL_WEBHOOK_SECRET = SECRET

function signBody(body: string): string {
  return createHmac('sha256', SECRET).update(body).digest('hex')
}

function makeRequest(body: object, sig?: string): Request {
  const rawBody = JSON.stringify(body)
  return new Request('https://app.contractly.test/api/webhooks/docuseal', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Docuseal-Signature': sig ?? signBody(rawBody),
    },
    body: rawBody,
  })
}

const mockContract = {
  id: 'ct-1', title: 'NDA Test', workspaceId: 'ws-1', status: 'PENDING_SIGNATURE', docusealSubmissionId: 99,
} as unknown as Contract

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract)
  jest.mocked(prisma.contract.update).mockResolvedValue({} as unknown as Contract)
  jest.mocked(prisma.statusEvent.create).mockResolvedValue({} as unknown as StatusEvent)
})

describe('POST /api/webhooks/docuseal', () => {
  it('returns 401 when signature is invalid', async () => {
    const req = makeRequest({ event_type: 'submission.completed', data: { id: 99 } }, 'bad-sig')
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('returns 200 and ignores non-completed events', async () => {
    const req = makeRequest({ event_type: 'submission.created', data: { id: 99 } })
    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(prisma.contract.update).not.toHaveBeenCalled()
  })

  it('transitions contract to ACTIVE on submission.completed', async () => {
    const payload = {
      event_type: 'submission.completed',
      data: {
        id: 99,
        documents: [{ url: 'https://docuseal.com/signed/ct-1.pdf' }],
      },
    }
    const req = makeRequest(payload)
    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(prisma.contract.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'ACTIVE',
          signedFileUrl: 'https://docuseal.com/signed/ct-1.pdf',
        }),
      })
    )
    expect(prisma.statusEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          toStatus: 'ACTIVE',
          triggeredBy: 'system',
        }),
      })
    )
  })

  it('returns 200 when no matching contract found (idempotent)', async () => {
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(null)
    const payload = { event_type: 'submission.completed', data: { id: 999, documents: [] } }
    const req = makeRequest(payload)
    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(prisma.contract.update).not.toHaveBeenCalled()
  })
})
