import {
  sendLegalReviewRequestEmail,
  sendLegalApprovedEmail,
  sendOverrideRequestEmail,
  sendOverrideDecisionEmail,
} from '../legal-notifications'

const mockSend = jest.fn().mockResolvedValue({ data: {}, error: null })
jest.mock('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({ emails: { send: mockSend } })),
}))

process.env.RESEND_API_KEY = 'test-key'
process.env.NEXT_PUBLIC_APP_URL = 'https://app.contractly.test'

beforeEach(() => mockSend.mockClear())

describe('sendLegalReviewRequestEmail', () => {
  it('sends email to approver with contract title and link', async () => {
    await sendLegalReviewRequestEmail({
      to: 'approver@test.com',
      contractTitle: 'NDA — Acme',
      reviewUrl: 'https://app.contractly.test/lawyer',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'approver@test.com',
        subject: expect.stringContaining('NDA — Acme'),
        html: expect.stringContaining('https://app.contractly.test/lawyer'),
      })
    )
  })
})

describe('sendLegalApprovedEmail', () => {
  it('sends approval confirmation to drafter', async () => {
    await sendLegalApprovedEmail({
      to: 'drafter@test.com',
      contractTitle: 'Vendor Agreement',
      contractUrl: 'https://app.contractly.test/contracts/ct-1',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'drafter@test.com',
        html: expect.stringContaining('Vendor Agreement'),
      })
    )
  })
})

describe('sendOverrideRequestEmail', () => {
  it('sends override request to admin', async () => {
    await sendOverrideRequestEmail({
      to: 'admin@test.com',
      contractTitle: 'NDA',
      reason: 'Low risk contract',
      reviewUrl: 'https://app.contractly.test/lawyer',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'admin@test.com' })
    )
  })
})

describe('sendOverrideDecisionEmail', () => {
  it('sends approval decision to requester', async () => {
    await sendOverrideDecisionEmail({
      to: 'user@test.com',
      contractTitle: 'NDA',
      approved: true,
      contractUrl: 'https://app.contractly.test/contracts/ct-1',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'user@test.com' })
    )
  })
})
