import { Resend } from 'resend'

let _resend: Resend | null = null
function getResend(): Resend {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY)
  return _resend
}

const FROM = 'Contractly <onboarding@resend.dev>'

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export async function sendReviewLinkEmail(params: {
  to: string
  contractTitle: string
  reviewUrl: string
  senderName: string
}): Promise<void> {
  const { error } = await getResend().emails.send({
    from: FROM,
    to: params.to,
    subject: `Please review: "${esc(params.contractTitle)}"`,
    html: `<p>${esc(params.senderName)} has shared a contract with you for review.</p>
<p><strong>${esc(params.contractTitle)}</strong></p>
<p><a href="${params.reviewUrl}">Review contract →</a></p>
<p style="color:#888;font-size:12px;">This link expires in 7 days.</p>
<p>— Contractly</p>`,
  })
  if (error) throw new Error(`Resend error: ${(error as { message: string }).message}`)
}

export async function sendContractApprovedByExternalEmail(params: {
  to: string
  contractTitle: string
  contractUrl: string
}): Promise<void> {
  const { error } = await getResend().emails.send({
    from: FROM,
    to: params.to,
    subject: `Approved: "${esc(params.contractTitle)}"`,
    html: `<p>Your contract has been approved by an external reviewer.</p>
<p><strong>${esc(params.contractTitle)}</strong></p>
<p><a href="${params.contractUrl}">View contract →</a></p>
<p>— Contractly</p>`,
  })
  if (error) throw new Error(`Resend error: ${(error as { message: string }).message}`)
}

export async function sendWorkspaceInvitationEmail(params: {
  to: string
  workspaceName: string
  inviterName: string
  inviteUrl: string
}): Promise<void> {
  const { error } = await getResend().emails.send({
    from: FROM,
    to: params.to,
    subject: `${esc(params.inviterName)} invited you to review contracts on Contractly`,
    html: `<p>${esc(params.inviterName)} has invited you to join <strong>${esc(params.workspaceName)}</strong> on Contractly as a Legal Reviewer.</p>
<p><a href="${params.inviteUrl}">Accept invitation →</a></p>
<p style="color:#888;font-size:12px;">This invitation expires in 7 days.</p>
<p>— Contractly</p>`,
  })
  if (error) throw new Error(`Resend error: ${(error as { message: string }).message}`)
}

export async function sendInvitationAcceptedEmail(params: {
  to: string
  accepteeName: string
  workspaceName: string
}): Promise<void> {
  const { error } = await getResend().emails.send({
    from: FROM,
    to: params.to,
    subject: `${esc(params.accepteeName)} joined ${esc(params.workspaceName)}`,
    html: `<p><strong>${esc(params.accepteeName)}</strong> has accepted your invitation and joined ${esc(params.workspaceName)} as a Legal Reviewer.</p>
<p>— Contractly</p>`,
  })
  if (error) throw new Error(`Resend error: ${(error as { message: string }).message}`)
}
