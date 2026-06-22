# E-Signature (DocuSeal) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow a contract owner to send a contract for e-signature via DocuSeal, track signing status, and automatically move the contract to ACTIVE once all parties have signed.

**Architecture:** A server action generates the contract PDF in-memory (reusing `@react-pdf/renderer`), uploads it to DocuSeal as a template, and creates a submission — all in one call. DocuSeal emails the signer directly. A webhook endpoint (`/api/webhooks/docuseal`) listens for `submission.completed` and transitions the contract to ACTIVE, storing the signed document URL. The UI adds a `SignaturePanel` to the contract detail page alongside the existing `ExternalReviewPanel`.

**Tech Stack:** DocuSeal REST API (cloud or self-hosted), `@react-pdf/renderer` (already installed), Next.js Route Handler for webhook, Prisma for status persistence.

**DocuSeal API reference:** https://www.docuseal.com/docs/api — verify exact request/response shapes before coding. Key endpoints:
- `POST /api/templates/pdf` — upload a PDF to create a template; returns `{ id: number }`
- `POST /api/submissions` — create a signing request from a template; returns `{ id: number, submitters: [{ slug: string }] }`
- Webhook event: `submission.completed` with payload containing `data.id`, `data.documents[0].url`
- Auth header: `X-Auth-Token: <DOCUSEAL_API_KEY>`

**Environment variables needed (add to `.env.local` and Vercel):**
```
DOCUSEAL_API_URL=https://api.docuseal.com
DOCUSEAL_API_KEY=your_key_here
DOCUSEAL_WEBHOOK_SECRET=your_webhook_secret_here
```

---

## File Map

**New files:**
- `lib/esign/docuseal.ts` — DocuSeal API wrapper: `uploadPdfTemplate`, `createSubmission`
- `lib/esign/__tests__/docuseal.test.ts`
- `lib/esign/signature-actions.ts` — Server Action: `sendForSignature`
- `lib/esign/__tests__/signature-actions.test.ts`
- `app/api/webhooks/docuseal/route.ts` — webhook POST handler
- `app/api/webhooks/__tests__/docuseal.test.ts`
- `components/signature-panel.tsx` — UI panel for contract detail page

**Modified files:**
- `prisma/schema.prisma` — add `docusealSubmissionId`, `signedFileUrl` to `Contract`
- `lib/contracts/queries.ts` — add new fields to `ContractDetailData` + query
- `app/(dashboard)/contracts/[id]/page.tsx` — render `SignaturePanel`

---

## Task 1: Schema — add DocuSeal fields to Contract

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Add two nullable fields to the `Contract` model**

In `prisma/schema.prisma`, inside the `Contract` model, after `legalApprovedAt DateTime? @map("legal_approved_at")`, add:

```prisma
  docusealSubmissionId Int?    @map("docuseal_submission_id")
  signedFileUrl        String? @map("signed_file_url")
```

- [ ] **Step 2: Validate schema**

```bash
cd /Users/dimeji/docs/Contractly && npx prisma validate
```

Expected: no errors.

- [ ] **Step 3: Generate migration (Supabase shadow DB fallback)**

```bash
cd /Users/dimeji/docs/Contractly && npx prisma migrate dev --name add_docuseal_fields --create-only
```

Get the migration folder name and apply:

```bash
MIGRATION=$(ls -t /Users/dimeji/docs/Contractly/prisma/migrations | head -1)
cd /Users/dimeji/docs/Contractly && npx prisma db execute --file prisma/migrations/$MIGRATION/migration.sql --schema prisma/schema.prisma
cd /Users/dimeji/docs/Contractly && npx prisma migrate resolve --applied $MIGRATION
cd /Users/dimeji/docs/Contractly && npx prisma generate
```

- [ ] **Step 4: Update `ContractDetailData` in `lib/contracts/queries.ts`**

Add two fields to the `ContractDetailData` type:

```typescript
  docusealSubmissionId: number | null
  signedFileUrl: string | null
```

And in the `return` block of `getContractById`, add:

```typescript
    docusealSubmissionId: contract.docusealSubmissionId,
    signedFileUrl: contract.signedFileUrl,
```

- [ ] **Step 5: Verify build**

```bash
cd /Users/dimeji/docs/Contractly && npm run build 2>&1 | tail -10
```

Expected: clean build.

- [ ] **Step 6: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add prisma/schema.prisma prisma/migrations/ lib/contracts/queries.ts && git commit -m "feat: add docusealSubmissionId and signedFileUrl fields to Contract"
```

---

## Task 2: DocuSeal API client + tests

**Files:**
- Create: `lib/esign/docuseal.ts`
- Create: `lib/esign/__tests__/docuseal.test.ts`

- [ ] **Step 1: Write failing tests**

Create `lib/esign/__tests__/docuseal.test.ts`:

```typescript
import { uploadPdfTemplate, createSubmission } from '../docuseal'

const mockFetch = jest.fn()
global.fetch = mockFetch

beforeEach(() => {
  mockFetch.mockReset()
  process.env.DOCUSEAL_API_URL = 'https://api.docuseal.com'
  process.env.DOCUSEAL_API_KEY = 'test-key'
})

describe('uploadPdfTemplate', () => {
  it('POSTs to /api/templates/pdf and returns template id', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 42 }),
    })
    const id = await uploadPdfTemplate(Buffer.from('pdf'), 'NDA — Acme')
    expect(id).toBe(42)
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.docuseal.com/api/templates/pdf',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Auth-Token': 'test-key' }),
      })
    )
  })

  it('throws when DocuSeal returns non-ok', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 422,
      text: async () => 'Unprocessable',
    })
    await expect(uploadPdfTemplate(Buffer.from('pdf'), 'NDA')).rejects.toThrow('DocuSeal uploadPdfTemplate failed: 422')
  })
})

describe('createSubmission', () => {
  it('POSTs to /api/submissions and returns submission id', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 99, submitters: [{ slug: 'abc123', email: 'signer@example.com' }] }),
    })
    const result = await createSubmission(42, { email: 'signer@example.com', name: 'Jane Doe' })
    expect(result.submissionId).toBe(99)
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.docuseal.com/api/submissions',
      expect.objectContaining({ method: 'POST' })
    )
  })

  it('throws when DocuSeal returns non-ok', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: async () => 'Bad request',
    })
    await expect(
      createSubmission(42, { email: 'x@y.com', name: 'X' })
    ).rejects.toThrow('DocuSeal createSubmission failed: 400')
  })
})
```

- [ ] **Step 2: Run tests — verify they FAIL**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/esign/__tests__/docuseal" 2>&1 | tail -5
```

Expected: FAIL (module not found).

- [ ] **Step 3: Implement `lib/esign/docuseal.ts`**

```typescript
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
```

- [ ] **Step 4: Run tests — verify they PASS**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/esign/__tests__/docuseal" 2>&1 | tail -10
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add lib/esign/ && git commit -m "feat: DocuSeal API client — uploadPdfTemplate, createSubmission"
```

---

## Task 3: `sendForSignature` Server Action + tests

**Files:**
- Create: `lib/esign/signature-actions.ts`
- Create: `lib/esign/__tests__/signature-actions.test.ts`

- [ ] **Step 1: Write failing tests**

Create `lib/esign/__tests__/signature-actions.test.ts`:

```typescript
import { sendForSignature } from '../signature-actions'
import { prisma } from '@/lib/db/client'
import { createSupabaseServerClient } from '@/lib/auth/session'
import type { Contract, WorkspaceMember, ContractSection, Counterparty } from '@prisma/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    contract: { findUnique: jest.fn(), update: jest.fn() },
    statusEvent: { create: jest.fn() },
    contractSection: { findMany: jest.fn() },
    counterparty: { findUnique: jest.fn() },
  },
}))
jest.mock('@/lib/auth/session')
jest.mock('@/lib/esign/docuseal', () => ({
  uploadPdfTemplate: jest.fn().mockResolvedValue(42),
  createSubmission: jest.fn().mockResolvedValue({ submissionId: 99 }),
}))
jest.mock('@react-pdf/renderer', () => ({
  renderToBuffer: jest.fn().mockResolvedValue(Buffer.from('pdf')),
}))
jest.mock('@/lib/pdf/contract-pdf', () => ({
  ContractPdf: () => null,
}))
jest.mock('react', () => ({
  ...jest.requireActual('react'),
  createElement: jest.fn().mockReturnValue(null),
}))

const mockMember = { id: 'member-1', workspaceId: 'ws-1', userId: 'user-1', role: 'admin', canApproveLegal: false } as unknown as WorkspaceMember
const mockContract = {
  id: 'ct-1', title: 'NDA Test', workspaceId: 'ws-1', status: 'DRAFT',
  category: 'NDA', counterpartyId: 'cp-1', legalApprovalStatus: 'NOT_REQUIRED',
  legalApprovedAt: null, createdAt: new Date(), docusealSubmissionId: null,
} as unknown as Contract
const mockSections = [{ id: 's-1', order: 1, name: 'Terms', content: 'Terms...', contractId: 'ct-1', updatedAt: new Date() }] as unknown as ContractSection[]
const mockCounterparty = { id: 'cp-1', name: 'Acme Ltd', contactInfo: 'acme@example.com', role: 'CLIENT', workspaceId: 'ws-1' } as unknown as Counterparty

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createSupabaseServerClient).mockResolvedValue({
    auth: { getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-1', email: 'owner@test.com' } } }) },
  } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>)
  jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
  jest.mocked(prisma.contract.findUnique).mockResolvedValue(mockContract)
  jest.mocked(prisma.contractSection.findMany).mockResolvedValue(mockSections)
  jest.mocked(prisma.counterparty.findUnique).mockResolvedValue(mockCounterparty)
  jest.mocked(prisma.contract.update).mockResolvedValue({} as unknown as Contract)
  jest.mocked(prisma.statusEvent.create).mockResolvedValue({} as never)
  process.env.NEXT_PUBLIC_APP_URL = 'https://app.contractly.test'
})

describe('sendForSignature', () => {
  it('returns error when not authenticated', async () => {
    jest.mocked(createSupabaseServerClient).mockResolvedValue({
      auth: { getUser: jest.fn().mockResolvedValue({ data: { user: null } }) },
    } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>)
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(null)
    const result = await sendForSignature('ct-1', 'signer@example.com', 'Jane Doe')
    expect(result).toHaveProperty('error')
  })

  it('returns error when contract not found', async () => {
    jest.mocked(prisma.contract.findUnique).mockResolvedValue(null)
    const result = await sendForSignature('bad-id', 'signer@example.com', 'Jane Doe')
    expect(result).toHaveProperty('error')
  })

  it('uploads PDF, creates submission, updates contract with submissionId', async () => {
    const { uploadPdfTemplate, createSubmission } = await import('@/lib/esign/docuseal')
    const result = await sendForSignature('ct-1', 'signer@example.com', 'Jane Doe')
    expect(uploadPdfTemplate).toHaveBeenCalled()
    expect(createSubmission).toHaveBeenCalledWith(42, { email: 'signer@example.com', name: 'Jane Doe' })
    expect(prisma.contract.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ docusealSubmissionId: 99, status: 'PENDING_SIGNATURE' }),
      })
    )
    expect(result).toBeNull()
  })
})
```

- [ ] **Step 2: Run tests — verify they FAIL**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/esign/__tests__/signature-actions" 2>&1 | tail -5
```

Expected: FAIL (module not found).

- [ ] **Step 3: Implement `lib/esign/signature-actions.ts`**

```typescript
'use server'

import React from 'react'
import { renderToBuffer } from '@react-pdf/renderer'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { uploadPdfTemplate, createSubmission } from '@/lib/esign/docuseal'
import { ContractPdf } from '@/lib/pdf/contract-pdf'
import { canTransition } from '@/lib/lifecycle/state-machine'

type ActionError = { error: string }

export async function sendForSignature(
  contractId: string,
  signerEmail: string,
  signerName: string
): Promise<null | ActionError> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) return { error: 'Not authenticated.' }

  const contract = await prisma.contract.findUnique({
    where: { id: contractId },
  })
  if (!contract || contract.workspaceId !== member.workspaceId) {
    return { error: 'Contract not found.' }
  }

  if (!canTransition(contract.status, 'PENDING_SIGNATURE')) {
    return { error: `Cannot send for signature from status ${contract.status}.` }
  }

  const sections = await prisma.contractSection.findMany({
    where: { contractId },
    orderBy: { order: 'asc' },
  })

  const counterparty = await prisma.counterparty.findUnique({
    where: { id: contract.counterpartyId },
  })

  try {
    const buffer = await renderToBuffer(
      React.createElement(ContractPdf, {
        title: contract.title,
        category: contract.category,
        counterpartyName: counterparty?.name ?? 'Counterparty',
        createdAt: contract.createdAt,
        sections,
        legalApprovalStatus: contract.legalApprovalStatus,
        legalApprovedAt: contract.legalApprovedAt,
      })
    )

    const templateId = await uploadPdfTemplate(Buffer.from(buffer), contract.title)
    const { submissionId } = await createSubmission(templateId, { email: signerEmail, name: signerName })

    await prisma.contract.update({
      where: { id: contractId },
      data: {
        docusealSubmissionId: submissionId,
        status: 'PENDING_SIGNATURE',
      },
    })

    await prisma.statusEvent.create({
      data: {
        contractId,
        fromStatus: contract.status,
        toStatus: 'PENDING_SIGNATURE',
        triggeredBy: 'user',
        triggeredByUserId: user.id,
        note: `Sent for signature to ${signerEmail}`,
      },
    })

    return null
  } catch (e) {
    console.error('[sendForSignature]', e)
    return { error: 'Failed to send for signature. Please try again.' }
  }
}
```

- [ ] **Step 4: Run tests — verify they PASS**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/esign/__tests__/signature-actions" 2>&1 | tail -10
```

Expected: 3 tests pass.

- [ ] **Step 5: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add lib/esign/signature-actions.ts lib/esign/__tests__/signature-actions.test.ts && git commit -m "feat: sendForSignature Server Action — PDF generation, DocuSeal upload, status transition"
```

---

## Task 4: DocuSeal webhook handler + tests

**Files:**
- Create: `app/api/webhooks/docuseal/route.ts`
- Create: `app/api/webhooks/__tests__/docuseal.test.ts`

The webhook fires when all signers have completed. It must:
1. Verify the `X-Docuseal-Signature` header using `DOCUSEAL_WEBHOOK_SECRET`
2. Parse the event — only handle `submission.completed`
3. Find the contract by `docusealSubmissionId`, transition to `ACTIVE`, store signed doc URL

**DocuSeal webhook signature:** DocuSeal signs the raw request body with HMAC-SHA256 using your webhook secret. The signature is sent in the `X-Docuseal-Signature` header as a hex string. Verify by computing `HMAC-SHA256(secret, rawBody)` and comparing.

- [ ] **Step 1: Write failing tests**

Create `app/api/webhooks/__tests__/docuseal.test.ts`:

```typescript
import { POST } from '../docuseal/route'
import { prisma } from '@/lib/db/client'
import { createHmac } from 'crypto'
import type { Contract } from '@prisma/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    contract: { findFirst: jest.fn(), update: jest.fn() },
    statusEvent: { create: jest.fn() },
  },
}))

const SECRET = 'test-webhook-secret'
process.env.DOCUSEAL_WEBHOOK_SECRET = SECRET

function signBody(body: string): string {
  return createHmac('sha256', SECRET).update(body).digest('hex')
}

function makeRequest(body: object, sig?: string): Request {
  const rawBody = JSON.stringify(body)
  return new Request('https://app.contractly.test/api/webhooks/docuseal', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Docuseal-Signature': sig ?? signBody(rawBody),
    },
    body: rawBody,
  })
}

const mockContract = {
  id: 'ct-1', title: 'NDA Test', workspaceId: 'ws-1', status: 'PENDING_SIGNATURE', docusealSubmissionId: 99,
} as unknown as Contract

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract)
  jest.mocked(prisma.contract.update).mockResolvedValue({} as unknown as Contract)
  jest.mocked(prisma.statusEvent.create).mockResolvedValue({} as never)
})

describe('POST /api/webhooks/docuseal', () => {
  it('returns 401 when signature is invalid', async () => {
    const req = makeRequest({ event_type: 'submission.completed', data: { id: 99 } }, 'bad-sig')
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('returns 200 and ignores non-completed events', async () => {
    const req = makeRequest({ event_type: 'submission.created', data: { id: 99 } })
    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(prisma.contract.update).not.toHaveBeenCalled()
  })

  it('transitions contract to ACTIVE on submission.completed', async () => {
    const payload = {
      event_type: 'submission.completed',
      data: {
        id: 99,
        documents: [{ url: 'https://docuseal.com/signed/ct-1.pdf' }],
      },
    }
    const req = makeRequest(payload)
    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(prisma.contract.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'ACTIVE',
          signedFileUrl: 'https://docuseal.com/signed/ct-1.pdf',
        }),
      })
    )
  })

  it('returns 200 when no matching contract found (idempotent)', async () => {
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(null)
    const payload = { event_type: 'submission.completed', data: { id: 999, documents: [] } }
    const req = makeRequest(payload)
    const res = await POST(req)
    expect(res.status).toBe(200)
  })
})
```

- [ ] **Step 2: Run tests — verify they FAIL**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="app/api/webhooks/__tests__/docuseal" 2>&1 | tail -5
```

Expected: FAIL (module not found).

- [ ] **Step 3: Implement `app/api/webhooks/docuseal/route.ts`**

```typescript
import { NextResponse } from 'next/server'
import { createHmac } from 'crypto'
import { prisma } from '@/lib/db/client'

type DocusealSubmissionCompletedPayload = {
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

  let payload: DocusealSubmissionCompletedPayload
  try {
    payload = JSON.parse(rawBody) as DocusealSubmissionCompletedPayload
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
```

- [ ] **Step 4: Run tests — verify they PASS**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="app/api/webhooks/__tests__/docuseal" 2>&1 | tail -10
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add app/api/webhooks/ && git commit -m "feat: DocuSeal webhook handler — signature.completed transitions contract to ACTIVE"
```

---

## Task 5: SignaturePanel UI + contract detail integration

**Files:**
- Create: `components/signature-panel.tsx`
- Modify: `app/(dashboard)/contracts/[id]/page.tsx`

- [ ] **Step 1: Create `components/signature-panel.tsx`**

```tsx
'use client'

import { useState, useTransition } from 'react'
import { sendForSignature } from '@/lib/esign/signature-actions'
import type { ContractStatus } from '@prisma/client'

type Props = {
  contractId: string
  contractStatus: ContractStatus
  counterpartyEmail: string | null
  signedFileUrl: string | null
  docusealSubmissionId: number | null
}

export default function SignaturePanel({
  contractId,
  contractStatus,
  counterpartyEmail,
  signedFileUrl,
  docusealSubmissionId,
}: Props) {
  const [isPending, startTransition] = useTransition()
  const [signerEmail, setSignerEmail] = useState(counterpartyEmail ?? '')
  const [signerName, setSignerName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(contractStatus === 'PENDING_SIGNATURE' && !!docusealSubmissionId)

  if (contractStatus === 'ACTIVE' && signedFileUrl) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-gray-900">Signature</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-green-700 bg-green-50 border border-green-100 px-2 py-1 rounded-full">
            ✓ Signed
          </span>
        </div>
        <a
          href={signedFileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full text-center text-sm text-blue-600 border border-blue-200 rounded-lg px-4 py-2 hover:bg-blue-50"
        >
          Download Signed Contract
        </a>
      </div>
    )
  }

  if (sent) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-gray-900">Signature</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-amber-700 bg-amber-50 border border-amber-100 px-2 py-1 rounded-full">
            Awaiting Signature
          </span>
        </div>
        <p className="text-xs text-gray-400">
          DocuSeal has emailed the signing link to the counterparty. The contract will move to Active once signed.
        </p>
      </div>
    )
  }

  const canSend = contractStatus === 'DRAFT' || contractStatus === 'PENDING_SIGNATURE'

  if (!canSend) {
    return null
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
      <h3 className="text-sm font-semibold text-gray-900">Send for Signature</h3>
      <p className="text-xs text-gray-500">
        DocuSeal will email a signing link to the counterparty.
      </p>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="space-y-2">
        <input
          type="email"
          placeholder="Counterparty email"
          value={signerEmail}
          onChange={e => setSignerEmail(e.target.value)}
          className="w-full text-xs border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="text"
          placeholder="Counterparty name (for DocuSeal)"
          value={signerName}
          onChange={e => setSignerName(e.target.value)}
          className="w-full text-xs border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <button
        disabled={isPending || !signerEmail.includes('@') || !signerName.trim()}
        onClick={() => startTransition(async () => {
          const result = await sendForSignature(contractId, signerEmail, signerName)
          if (result?.error) setError(result.error)
          else setSent(true)
        })}
        className="w-full text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-xl px-4 py-2.5"
      >
        {isPending ? 'Sending…' : 'Send for Signature'}
      </button>
    </div>
  )
}
```

- [ ] **Step 2: Update `app/(dashboard)/contracts/[id]/page.tsx`**

Read the file. Add the `SignaturePanel` import and render it below `ExternalReviewPanel`:

```typescript
import SignaturePanel from '@/components/signature-panel'
```

In the return JSX, after the `ExternalReviewPanel` block, add:

```tsx
<SignaturePanel
  contractId={contract.id}
  contractStatus={contract.status}
  counterpartyEmail={contract.counterparty.contactInfo}
  signedFileUrl={contract.signedFileUrl}
  docusealSubmissionId={contract.docusealSubmissionId}
/>
```

- [ ] **Step 3: TypeScript check**

```bash
cd /Users/dimeji/docs/Contractly && npx tsc --noEmit 2>&1 | grep -v "node_modules" | grep -v "\.test\." | grep "error" | head -10
```

Expected: no errors.

- [ ] **Step 4: Build check**

```bash
cd /Users/dimeji/docs/Contractly && npm run build 2>&1 | tail -10
```

Expected: clean build.

- [ ] **Step 5: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add components/signature-panel.tsx "app/(dashboard)/contracts/[id]/page.tsx" && git commit -m "feat: SignaturePanel UI — send for signature, awaiting state, signed document download"
```

---

## Final: Full test run + build

- [ ] **Run all tests**

```bash
cd /Users/dimeji/docs/Contractly && npm test 2>&1 | tail -10
```

Expected: all tests pass (171 + ~11 new = ~182 tests).

- [ ] **Production build**

```bash
cd /Users/dimeji/docs/Contractly && npm run build 2>&1 | tail -15
```

Expected: all routes build cleanly.

- [ ] **Commit if clean**

```bash
cd /Users/dimeji/docs/Contractly && git add -A && git commit -m "chore: all tests green, build clean — DocuSeal e-signature complete" --allow-empty
```

---

## Post-implementation: DocuSeal configuration

After deploying to Vercel, complete these manual steps in the DocuSeal dashboard:

1. Add environment variables in Vercel: `DOCUSEAL_API_URL`, `DOCUSEAL_API_KEY`, `DOCUSEAL_WEBHOOK_SECRET`
2. In DocuSeal → Webhooks, add: `https://your-app.vercel.app/api/webhooks/docuseal`
3. Select event: `submission.completed`
4. Copy the webhook secret DocuSeal gives you into `DOCUSEAL_WEBHOOK_SECRET`
5. Test by creating a contract, sending it for signature, and self-signing via the DocuSeal link
