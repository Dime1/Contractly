import { NextRequest } from 'next/server'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    contract: { findMany: jest.fn() },
    reminder: { create: jest.fn() },
  },
}))

jest.mock('@supabase/supabase-js', () => {
  const mockGetUserById = jest.fn()
  return {
    createClient: jest.fn(() => ({
      auth: { admin: { getUserById: mockGetUserById } },
    })),
    __getMockGetUserById: () => mockGetUserById,
  }
})

jest.mock('@/lib/lifecycle/reminder-scheduler', () => ({
  getRemindersToSend: jest.fn(),
}))

jest.mock('@/lib/lifecycle/reminders', () => ({
  getReminderInfo: jest.fn(),
}))

jest.mock('@/lib/email/resend', () => ({
  sendReminderEmail: jest.fn(),
}))

import { prisma } from '@/lib/db/client'
import { getRemindersToSend } from '@/lib/lifecycle/reminder-scheduler'
import { getReminderInfo } from '@/lib/lifecycle/reminders'
import { sendReminderEmail } from '@/lib/email/resend'

process.env.CRON_SECRET = 'test-secret'
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key'
process.env.NEXT_PUBLIC_APP_URL = 'https://app.contractly.ng'

function makeReq(secret = 'test-secret'): NextRequest {
  return new NextRequest('http://localhost/api/cron/reminders', {
    headers: { authorization: `Bearer ${secret}` },
  })
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('GET /api/cron/reminders', () => {
  it('returns 401 when Authorization header is missing', async () => {
    const { GET } = await import('../route')
    const req = new NextRequest('http://localhost/api/cron/reminders')
    const res = await GET(req)
    expect(res.status).toBe(401)
  })

  it('returns 401 when secret is wrong', async () => {
    const { GET } = await import('../route')
    const res = await GET(makeReq('wrong-secret'))
    expect(res.status).toBe(401)
  })

  it('returns ok with sent=0 when no contracts', async () => {
    const { GET } = await import('../route')
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    const res = await GET(makeReq())
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, sent: 0, errors: 0 })
  })

  it('sends email and records reminder for a due contract', async () => {
    const { GET } = await import('../route')
    const { __getMockGetUserById } = jest.requireMock('@supabase/supabase-js')
    const contract = {
      id: 'ct-1', title: 'Office Lease', status: 'ACTIVE',
      endDate: new Date('2026-07-01'), noticePeriodDays: 30,
      counterparty: { name: 'Acme Corp' },
      owner: { userId: 'user-1' },
      reminders: [],
    }
    jest.mocked(prisma.contract.findMany).mockResolvedValue([contract] as never)
    jest.mocked(getRemindersToSend).mockReturnValue(['DAYS_30'])
    jest.mocked(getReminderInfo).mockReturnValue({ daysUntilExpiry: 15 } as never)
    __getMockGetUserById().mockResolvedValue({ data: { user: { email: 'owner@example.com' } } })
    jest.mocked(prisma.reminder.create).mockResolvedValue({} as never)
    jest.mocked(sendReminderEmail).mockResolvedValue(undefined)

    const res = await GET(makeReq())
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, sent: 1, errors: 0 })
    expect(sendReminderEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'owner@example.com',
        contractTitle: 'Office Lease',
        reminderType: 'DAYS_30',
      })
    )
    expect(prisma.reminder.create).toHaveBeenCalledWith({
      data: { contractId: 'ct-1', reminderType: 'DAYS_30' },
    })
  })

  it('counts errors and continues when email send fails', async () => {
    const { GET } = await import('../route')
    const { __getMockGetUserById } = jest.requireMock('@supabase/supabase-js')
    const contract = {
      id: 'ct-1', title: 'Office Lease', status: 'ACTIVE',
      endDate: new Date('2026-07-01'), noticePeriodDays: 30,
      counterparty: { name: 'Acme Corp' },
      owner: { userId: 'user-1' },
      reminders: [],
    }
    jest.mocked(prisma.contract.findMany).mockResolvedValue([contract] as never)
    jest.mocked(getRemindersToSend).mockReturnValue(['DAYS_30'])
    jest.mocked(getReminderInfo).mockReturnValue({ daysUntilExpiry: 15 } as never)
    __getMockGetUserById().mockResolvedValue({ data: { user: { email: 'owner@example.com' } } })
    jest.mocked(sendReminderEmail).mockRejectedValue(new Error('Resend error'))

    const res = await GET(makeReq())
    expect(await res.json()).toEqual({ ok: true, sent: 0, errors: 1 })
  })

  it('skips contract when owner email is not found', async () => {
    const { GET } = await import('../route')
    const { __getMockGetUserById } = jest.requireMock('@supabase/supabase-js')
    const contract = {
      id: 'ct-1', title: 'Office Lease', status: 'ACTIVE',
      endDate: new Date('2026-07-01'), noticePeriodDays: 30,
      counterparty: { name: 'Acme Corp' },
      owner: { userId: 'user-1' },
      reminders: [],
    }
    jest.mocked(prisma.contract.findMany).mockResolvedValue([contract] as never)
    jest.mocked(getRemindersToSend).mockReturnValue(['DAYS_30'])
    __getMockGetUserById().mockResolvedValue({ data: { user: { email: null } } })

    const res = await GET(makeReq())
    expect(await res.json()).toEqual({ ok: true, sent: 0, errors: 0 })
    expect(sendReminderEmail).not.toHaveBeenCalled()
  })

  it('counts sent but logs error when DB record fails after email send', async () => {
    const { GET } = await import('../route')
    const { __getMockGetUserById } = jest.requireMock('@supabase/supabase-js')
    const contract = {
      id: 'ct-1', title: 'Office Lease', status: 'ACTIVE',
      endDate: new Date('2026-07-01'), noticePeriodDays: 30,
      counterparty: { name: 'Acme Corp' },
      owner: { userId: 'user-1' },
      reminders: [],
    }
    jest.mocked(prisma.contract.findMany).mockResolvedValue([contract] as never)
    jest.mocked(getRemindersToSend).mockReturnValue(['DAYS_30'])
    jest.mocked(getReminderInfo).mockReturnValue({ daysUntilExpiry: 15 } as never)
    __getMockGetUserById().mockResolvedValue({ data: { user: { email: 'owner@example.com' } } })
    jest.mocked(sendReminderEmail).mockResolvedValue(undefined)
    jest.mocked(prisma.reminder.create).mockRejectedValue(new Error('DB error'))

    const res = await GET(makeReq())
    // Email was sent (sent=1), DB failed but not counted as error
    expect(await res.json()).toEqual({ ok: true, sent: 1, errors: 0 })
  })
})
