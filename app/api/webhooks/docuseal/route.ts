import { NextResponse } from 'next/server'
import { createHmac } from 'crypto'
import { prisma } from '@/lib/db/client'

type DocusealPayload = {
  event_type: string
  data: {
    id: number
    documents?: Array<{ url: string }>
  }
}

function verifySignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
  return expected === signature
}

export async function POST(request: Request): Promise<NextResponse> {
  const rawBody = await request.text()
  const signature = request.headers.get('X-Docuseal-Signature') ?? ''
  const secret = process.env.DOCUSEAL_WEBHOOK_SECRET ?? ''

  if (!verifySignature(rawBody, signature, secret)) {
    return new NextResponse('Unauthorized', { status: 401 })
  }

  let payload: DocusealPayload
  try {
    payload = JSON.parse(rawBody) as DocusealPayload
  } catch {
    return new NextResponse('Bad Request', { status: 400 })
  }

  if (payload.event_type !== 'submission.completed') {
    return NextResponse.json({ ok: true })
  }

  const submissionId = payload.data.id
  const signedFileUrl = payload.data.documents?.[0]?.url ?? null

  const contract = await prisma.contract.findFirst({
    where: { docusealSubmissionId: submissionId },
    select: { id: true, status: true, title: true },
  })

  if (!contract) {
    return NextResponse.json({ ok: true })
  }

  try {
    await prisma.contract.update({
      where: { id: contract.id },
      data: { status: 'ACTIVE', signedFileUrl },
    })

    await prisma.statusEvent.create({
      data: {
        contractId: contract.id,
        fromStatus: contract.status,
        toStatus: 'ACTIVE',
        triggeredBy: 'system',
        note: 'Contract signed via DocuSeal',
      },
    })
  } catch (e) {
    console.error('[docuseal webhook]', e)
  }

  return NextResponse.json({ ok: true })
}
