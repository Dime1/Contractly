import {
  sendReviewLinkEmail,
  sendContractApprovedByExternalEmail,
  sendWorkspaceInvitationEmail,
  sendInvitationAcceptedEmail,
} from '../external-review-notifications'

const mockSend = jest.fn().mockResolvedValue({ data: {}, error: null })
jest.mock('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({ emails: { send: mockSend } })),
}))

process.env.RESEND_API_KEY = 'test-key'
process.env.NEXT_PUBLIC_APP_URL = 'https://app.contractly.test'

beforeEach(() => mockSend.mockClear())

describe('sendReviewLinkEmail', () => {
  it('sends review link to external lawyer', async () => {
    await sendReviewLinkEmail({
      to: 'lawyer@firm.com',
      contractTitle: 'NDA — Acme',
      reviewUrl: 'https://app.contractly.test/review/tok-abc',
      senderName: 'John Doe',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'lawyer@firm.com',
        html: expect.stringContaining('https://app.contractly.test/review/tok-abc'),
      })
    )
  })

  it('HTML-escapes the contract title', async () => {
    await sendReviewLinkEmail({
      to: 'lawyer@firm.com',
      contractTitle: '<script>alert(1)</script>',
      reviewUrl: 'https://app.contractly.test/review/tok',
      senderName: 'Jane',
    })
    const html = mockSend.mock.calls[0][0].html as string
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })
})

describe('sendContractApprovedByExternalEmail', () => {
  it('notifies contract owner of external approval', async () => {
    await sendContractApprovedByExternalEmail({
      to: 'owner@company.com',
      contractTitle: 'NDA — Acme',
      contractUrl: 'https://app.contractly.test/contracts/ct-1',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'owner@company.com' })
    )
  })
})

describe('sendWorkspaceInvitationEmail', () => {
  it('sends invitation to external lawyer', async () => {
    await sendWorkspaceInvitationEmail({
      to: 'lawyer@firm.com',
      workspaceName: 'Acme Ltd',
      inviterName: 'John Doe',
      inviteUrl: 'https://app.contractly.test/invite/inv-tok',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'lawyer@firm.com',
        html: expect.stringContaining('https://app.contractly.test/invite/inv-tok'),
      })
    )
  })
})

describe('sendInvitationAcceptedEmail', () => {
  it('notifies inviter when invitation is accepted', async () => {
    await sendInvitationAcceptedEmail({
      to: 'owner@company.com',
      accepteeName: 'Jane Smith',
      workspaceName: 'Acme Ltd',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'owner@company.com' })
    )
  })
})
