function apiUrl(path: string): string {
  const base = process.env.DOCUSEAL_API_URL ?? 'https://api.docuseal.com'
  return `${base.replace(/\/$/, '')}${path}`
}

function authHeaders(): Record<string, string> {
  return {
    'X-Auth-Token': process.env.DOCUSEAL_API_KEY ?? '',
    'Content-Type': 'application/json',
  }
}

export async function uploadPdfTemplate(
  pdfBuffer: Buffer,
  name: string
): Promise<number> {
  const body = JSON.stringify({
    name,
    documents: [
      {
        name: `${name}.pdf`,
        file: pdfBuffer.toString('base64'),
      },
    ],
  })

  const res = await fetch(apiUrl('/api/templates/pdf'), {
    method: 'POST',
    headers: authHeaders(),
    body,
  })

  if (!res.ok) {
    throw new Error(`DocuSeal uploadPdfTemplate failed: ${res.status}`)
  }

  const data = (await res.json()) as { id: number }
  return data.id
}

export async function createSubmission(
  templateId: number,
  signer: { email: string; name: string },
  sendEmail = true
): Promise<{ submissionId: number }> {
  const body = JSON.stringify({
    template_id: templateId,
    send_email: sendEmail,
    submitters: [{ email: signer.email, name: signer.name, role: 'Signer' }],
  })

  const res = await fetch(apiUrl('/api/submissions'), {
    method: 'POST',
    headers: authHeaders(),
    body,
  })

  if (!res.ok) {
    throw new Error(`DocuSeal createSubmission failed: ${res.status}`)
  }

  const data = (await res.json()) as { id: number; submitters: unknown[] }
  return { submissionId: data.id }
}
