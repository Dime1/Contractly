// jest.mock is hoisted before imports. Per this project's convention
// (feedback-testing.md), outer variables cannot be referenced in the factory.
// We expose the send spy by storing it on the mock return value so we can
// retrieve it via jest.requireMock() after the module is loaded.

jest.mock('resend', () => {
  const mockSend = jest.fn()
  const mockResendInstance = { emails: { send: mockSend } }
  return {
    Resend: jest.fn().mockReturnValue(mockResendInstance),
    __mockSend: mockSend, // exposed for test access
  }
})

import { sendReminderEmail } from '../resend'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockResendModule = jest.requireMock('resend') as any
const mockSend: jest.Mock = mockResendModule.__mockSend

beforeEach(() => {
  mockSend.mockResolvedValue({ data: { id: 'email-123' }, error: null })
})

const baseParams = {
  to: 'owner@example.com',
  contractTitle: 'Office Lease',
  counterpartyName: 'Acme Corp',
  daysUntilExpiry: 25,
  reminderType: 'DAYS_30' as const,
  contractUrl: 'https://app.contractly.ng/contracts/ct-1',
}

describe('sendReminderEmail', () => {
  it('sends email with correct recipient and subject for DAYS_30', async () => {
    await sendReminderEmail(baseParams)
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'owner@example.com',
        subject: expect.stringContaining('30 days'),
      })
    )
  })

  it('sends from onboarding@resend.dev', async () => {
    await sendReminderEmail(baseParams)
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ from: expect.stringContaining('onboarding@resend.dev') })
    )
  })

  it('uses "7 days" label for DAYS_7', async () => {
    await sendReminderEmail({ ...baseParams, reminderType: 'DAYS_7', daysUntilExpiry: 5 })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ subject: expect.stringContaining('7 days') })
    )
  })

  it('uses "notice deadline" label for NOTICE_PERIOD', async () => {
    await sendReminderEmail({ ...baseParams, reminderType: 'NOTICE_PERIOD', daysUntilExpiry: 31 })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ subject: expect.stringContaining('notice deadline') })
    )
  })
})
