import { Resend } from 'resend'
import type { ReminderType } from '@prisma/client'

const resend = new Resend(process.env.RESEND_API_KEY)

const LABELS: Record<ReminderType, string> = {
  DAYS_60: '60 days',
  DAYS_30: '30 days',
  DAYS_7: '7 days',
  NOTICE_PERIOD: 'your notice deadline',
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
  const label = LABELS[params.reminderType]
  await resend.emails.send({
    from: 'Contractly <onboarding@resend.dev>',
    to: params.to,
    subject: `Action required: "${params.contractTitle}" expires in ${label}`,
    html: `
      <p>Hi,</p>
      <p>Your contract <strong>${params.contractTitle}</strong> with ${params.counterpartyName}
      expires in <strong>${label}</strong> (${params.daysUntilExpiry} days).</p>
      <p><a href="${params.contractUrl}">View contract →</a></p>
      <p>— Contractly</p>
    `,
  })
}
