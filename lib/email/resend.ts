import { Resend } from 'resend'
import type { ReminderType } from '@prisma/client'

// Instantiated lazily inside sendReminderEmail so that missing RESEND_API_KEY
// during build-time module evaluation does not throw.
let _resend: Resend | null = null
function getResend(): Resend {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY)
  return _resend
}

const FROM_ADDRESS = 'Contractly <onboarding@resend.dev>'

const LABELS: Record<ReminderType, string> = {
  DAYS_60: '60 days',
  DAYS_30: '30 days',
  DAYS_7: '7 days',
  NOTICE_PERIOD: 'your notice deadline',
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

export type SendReminderEmailParams = {
  to: string
  contractTitle: string
  counterpartyName: string
  daysUntilExpiry: number
  reminderType: ReminderType
  contractUrl: string
}

export async function sendReminderEmail(params: SendReminderEmailParams): Promise<void> {
  if (!process.env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY environment variable is required')
  }

  const label = LABELS[params.reminderType]
  const title = escapeHtml(params.contractTitle)
  const counterparty = escapeHtml(params.counterpartyName)
  const url =
    params.contractUrl.startsWith('https://') || params.contractUrl.startsWith('http://')
      ? params.contractUrl
      : '#'

  const { error } = await getResend().emails.send({
    from: FROM_ADDRESS,
    to: params.to,
    subject: `Action required: "${params.contractTitle}" expires in ${label}`,
    html: `
      <p>Hi,</p>
      <p>Your contract <strong>${title}</strong> with ${counterparty}
      expires in <strong>${label}</strong> (${params.daysUntilExpiry} days).</p>
      <p><a href="${url}">View contract →</a></p>
      <p>— Contractly</p>
    `,
  })

  if (error) {
    throw new Error(`Resend API error: ${error.message}`)
  }
}
