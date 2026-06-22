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

export async function sendLegalReviewRequestEmail(params: {
  to: string
  contractTitle: string
  reviewUrl: string
}): Promise<void> {
  const { error } = await getResend().emails.send({
    from: FROM,
    to: params.to,
    subject: `Legal review requested: "${params.contractTitle}"`,
    html: `<p>A contract requires your legal review.</p>
<p><strong>${esc(params.contractTitle)}</strong></p>
<p><a href="${params.reviewUrl}">Review contract →</a></p>
<p>— Contractly</p>`,
  })
  if (error) throw new Error(`Resend error: ${(error as { message: string }).message}`)
}

export async function sendLegalApprovedEmail(params: {
  to: string
  contractTitle: string
  contractUrl: string
}): Promise<void> {
  const { error } = await getResend().emails.send({
    from: FROM,
    to: params.to,
    subject: `Approved: "${params.contractTitle}"`,
    html: `<p>Your contract has been legally approved.</p>
<p><strong>${esc(params.contractTitle)}</strong></p>
<p><a href="${params.contractUrl}">View contract →</a></p>
<p>— Contractly</p>`,
  })
  if (error) throw new Error(`Resend error: ${(error as { message: string }).message}`)
}

export async function sendOverrideRequestEmail(params: {
  to: string
  contractTitle: string
  reason: string
  reviewUrl: string
}): Promise<void> {
  const { error } = await getResend().emails.send({
    from: FROM,
    to: params.to,
    subject: `Override requested: "${params.contractTitle}"`,
    html: `<p>A legal approval override has been requested.</p>
<p><strong>${esc(params.contractTitle)}</strong></p>
<p>Reason: ${esc(params.reason)}</p>
<p><a href="${params.reviewUrl}">Review request →</a></p>
<p>— Contractly</p>`,
  })
  if (error) throw new Error(`Resend error: ${(error as { message: string }).message}`)
}

export async function sendOverrideDecisionEmail(params: {
  to: string
  contractTitle: string
  approved: boolean
  contractUrl: string
}): Promise<void> {
  const decision = params.approved ? 'approved' : 'denied'
  const { error } = await getResend().emails.send({
    from: FROM,
    to: params.to,
    subject: `Override ${decision}: "${params.contractTitle}"`,
    html: `<p>Your override request has been <strong>${decision}</strong>.</p>
<p><strong>${esc(params.contractTitle)}</strong></p>
<p><a href="${params.contractUrl}">View contract →</a></p>
<p>— Contractly</p>`,
  })
  if (error) throw new Error(`Resend error: ${(error as { message: string }).message}`)
}
