# External Legal Review — Implementation Plan
**Date:** 2026-06-22
**Spec:** `docs/superpowers/specs/2026-06-22-external-legal-review.md`
**Goal:** Allow businesses to share contracts with external lawyers via a secure token link (no account required) or invite them as workspace members with legal approver access.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

---

## File Map

**New files:**
- `lib/legal/review-tokens.ts` — generate, validate, revoke, use tokens
- `lib/legal/__tests__/review-tokens.test.ts`
- `lib/workspace/invitations.ts` — create, validate, accept invitations
- `lib/workspace/__tests__/invitations.test.ts`
- `lib/email/external-review-notifications.ts` — invitation + approval emails
- `lib/email/__tests__/external-review-notifications.test.ts`
- `lib/legal/review-actions.ts` — Server Actions for review token + invitation flows
- `lib/legal/__tests__/review-actions.test.ts`
- `app/review/[token]/page.tsx` — public external review page (no auth)
- `app/review/[token]/approve-button.tsx` — client approve button
- `app/invite/[token]/page.tsx` — public invitation acceptance page (no auth)
- `app/(dashboard)/settings/team/page.tsx` — team + invitations management page
- `components/external-review-panel.tsx` — "Share Review Link" + "Invite as Member" UI panel

**Modified files:**
- `prisma/schema.prisma` — ContractReviewToken + WorkspaceInvitation models + relations
- `app/(dashboard)/contracts/[id]/page.tsx` — add ExternalReviewPanel to contract detail
- `app/(dashboard)/contracts/[id]/edit/section-editor-client.tsx` — add ExternalReviewPanel link

---

## Task 1: Prisma schema — ContractReviewToken + WorkspaceInvitation

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Add ContractReviewToken model**

After the `LegalOverrideRequest` model, add:

```prisma
model ContractReviewToken {
  id          String    @id @default(cuid())
  contractId  String    @map("contract_id")
  token       String    @unique @default(cuid())
  createdById String    @map("created_by_id")
  expiresAt   DateTime  @map("expires_at")
  revokedAt   DateTime? @map("revoked_at")
  usedAt      DateTime? @map("used_at")
  createdAt   DateTime  @default(now()) @map("created_at")

  contract  Contract        @relation(fields: [contractId], references: [id], onDelete: Cascade)
  createdBy WorkspaceMember @relation("ReviewTokensCreated", fields: [createdById], references: [id])

  @@index([token])
  @@index([contractId])
  @@map("contract_review_tokens")
}

model WorkspaceInvitation {
  id              String    @id @default(cuid())
  workspaceId     String    @map("workspace_id")
  email           String
  canApproveLegal Boolean   @default(true) @map("can_approve_legal")
  token           String    @unique @default(cuid())
  invitedById     String    @map("invited_by_id")
  acceptedAt      DateTime? @map("accepted_at")
  expiresAt       DateTime  @map("expires_at")
  createdAt       DateTime  @default(now()) @map("created_at")

  workspace Workspace       @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  invitedBy WorkspaceMember @relation("InvitationsSent", fields: [invitedById], references: [id])

  @@unique([workspaceId, email])
  @@index([token])
  @@map("workspace_invitations")
}
```

- [ ] **Step 2: Add relations to existing models**

In `Contract`, after `legalOverrideRequest LegalOverrideRequest?`:
```prisma
  reviewTokens ContractReviewToken[]
```

In `Workspace`, after `workflowRules WorkflowRule[]`:
```prisma
  invitations WorkspaceInvitation[]
```

In `WorkspaceMember`, after `overrideReviews LegalOverrideRequest[] @relation("OverrideReviewer")`:
```prisma
  reviewTokensCreated ContractReviewToken[] @relation("ReviewTokensCreated")
  invitationsSent     WorkspaceInvitation[] @relation("InvitationsSent")
```

- [ ] **Step 3: Validate schema**

```bash
cd /Users/dimeji/docs/Contractly && npx prisma validate
```

- [ ] **Step 4: Run migration (use fallback — Supabase shadow DB issue)**

```bash
cd /Users/dimeji/docs/Contractly && npx prisma migrate dev --name add_review_tokens_and_invitations --create-only
cd /Users/dimeji/docs/Contractly && npx prisma db execute --file prisma/migrations/$(ls -t prisma/migrations | head -1)/migration.sql --schema prisma/schema.prisma && npx prisma migrate resolve --applied $(ls -t prisma/migrations | head -1) && npx prisma generate
```

- [ ] **Step 5: Verify build**

```bash
cd /Users/dimeji/docs/Contractly && npm run build 2>&1 | tail -10
```

- [ ] **Step 6: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add prisma/schema.prisma prisma/migrations/ && git commit -m "feat: add ContractReviewToken and WorkspaceInvitation to schema"
```

---

## Task 2: Review token lib + tests

**Files:**
- Create: `lib/legal/review-tokens.ts`
- Create: `lib/legal/__tests__/review-tokens.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// lib/legal/__tests__/review-tokens.test.ts
import { generateReviewToken, validateReviewToken, useReviewToken, revokeReviewToken, getContractReviewTokens } from '../review-tokens'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    contractReviewToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
  },
}))

beforeEach(() => jest.clearAllMocks())

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
const pastDate = new Date(Date.now() - 1000)

const mockToken = {
  id: 'rt-1', contractId: 'ct-1', token: 'tok-abc', createdById: 'member-1',
  expiresAt: futureDate, revokedAt: null, usedAt: null, createdAt: new Date(),
}

describe('generateReviewToken', () => {
  it('creates a token with 7-day expiry', async () => {
    jest.mocked(prisma.contractReviewToken.create).mockResolvedValue(mockToken as never)
    await generateReviewToken('ct-1', 'member-1')
    expect(prisma.contractReviewToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ contractId: 'ct-1', createdById: 'member-1' }),
      })
    )
  })
})

describe('validateReviewToken', () => {
  it('returns token when valid', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue(mockToken as never)
    const result = await validateReviewToken('tok-abc')
    expect(result).toEqual({ valid: true, token: mockToken })
  })

  it('returns invalid when token not found', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue(null)
    const result = await validateReviewToken('bad-token')
    expect(result).toEqual({ valid: false, reason: 'not_found' })
  })

  it('returns invalid when expired', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue({
      ...mockToken, expiresAt: pastDate,
    } as never)
    const result = await validateReviewToken('tok-abc')
    expect(result).toEqual({ valid: false, reason: 'expired' })
  })

  it('returns invalid when already used', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue({
      ...mockToken, usedAt: new Date(),
    } as never)
    const result = await validateReviewToken('tok-abc')
    expect(result).toEqual({ valid: false, reason: 'used' })
  })

  it('returns invalid when revoked', async () => {
    jest.mocked(prisma.contractReviewToken.findUnique).mockResolvedValue({
      ...mockToken, revokedAt: new Date(),
    } as never)
    const result = await validateReviewToken('tok-abc')
    expect(result).toEqual({ valid: false, reason: 'revoked' })
  })
})

describe('useReviewToken', () => {
  it('sets usedAt on the token', async () => {
    jest.mocked(prisma.contractReviewToken.update).mockResolvedValue({} as never)
    await useReviewToken('rt-1')
    expect(prisma.contractReviewToken.update).toHaveBeenCalledWith({
      where: { id: 'rt-1' },
      data: { usedAt: expect.any(Date) },
    })
  })
})

describe('revokeReviewToken', () => {
  it('sets revokedAt on the token', async () => {
    jest.mocked(prisma.contractReviewToken.update).mockResolvedValue({} as never)
    await revokeReviewToken('rt-1')
    expect(prisma.contractReviewToken.update).toHaveBeenCalledWith({
      where: { id: 'rt-1' },
      data: { revokedAt: expect.any(Date) },
    })
  })
})
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/legal/__tests__/review-tokens" 2>&1 | tail -5
```

- [ ] **Step 3: Implement review-tokens.ts**

```typescript
// lib/legal/review-tokens.ts
import { prisma } from '@/lib/db/client'
import type { ContractReviewToken } from '@prisma/client'

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000

export async function generateReviewToken(
  contractId: string,
  createdById: string
): Promise<ContractReviewToken> {
  return prisma.contractReviewToken.create({
    data: {
      contractId,
      createdById,
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    },
  })
}

type ValidationResult =
  | { valid: true; token: ContractReviewToken }
  | { valid: false; reason: 'not_found' | 'expired' | 'used' | 'revoked' }

export async function validateReviewToken(token: string): Promise<ValidationResult> {
  const record = await prisma.contractReviewToken.findUnique({ where: { token } })
  if (!record) return { valid: false, reason: 'not_found' }
  if (record.revokedAt) return { valid: false, reason: 'revoked' }
  if (record.usedAt) return { valid: false, reason: 'used' }
  if (record.expiresAt < new Date()) return { valid: false, reason: 'expired' }
  return { valid: true, token: record }
}

export async function useReviewToken(id: string): Promise<void> {
  await prisma.contractReviewToken.update({
    where: { id },
    data: { usedAt: new Date() },
  })
}

export async function revokeReviewToken(id: string): Promise<void> {
  await prisma.contractReviewToken.update({
    where: { id },
    data: { revokedAt: new Date() },
  })
}

export async function getContractReviewTokens(contractId: string): Promise<ContractReviewToken[]> {
  return prisma.contractReviewToken.findMany({
    where: { contractId },
    orderBy: { createdAt: 'desc' },
  })
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/legal/__tests__/review-tokens" 2>&1 | tail -10
```

Expected: 8 tests pass.

- [ ] **Step 5: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add lib/legal/review-tokens.ts lib/legal/__tests__/review-tokens.test.ts && git commit -m "feat: ContractReviewToken lib — generate, validate, use, revoke"
```

---

## Task 3: Workspace invitations lib + tests

**Files:**
- Create: `lib/workspace/invitations.ts`
- Create: `lib/workspace/__tests__/invitations.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// lib/workspace/__tests__/invitations.test.ts
import { createInvitation, validateInvitation, acceptInvitation } from '../invitations'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceInvitation: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
    },
    workspaceMember: { create: jest.fn() },
  },
}))

beforeEach(() => jest.clearAllMocks())

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
const pastDate = new Date(Date.now() - 1000)

const mockInvitation = {
  id: 'inv-1', workspaceId: 'ws-1', email: 'lawyer@example.com', canApproveLegal: true,
  token: 'inv-tok-abc', invitedById: 'member-1', acceptedAt: null,
  expiresAt: futureDate, createdAt: new Date(),
}

describe('createInvitation', () => {
  it('creates invitation with 7-day expiry', async () => {
    jest.mocked(prisma.workspaceInvitation.create).mockResolvedValue(mockInvitation as never)
    await createInvitation('ws-1', 'lawyer@example.com', 'member-1')
    expect(prisma.workspaceInvitation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          workspaceId: 'ws-1',
          email: 'lawyer@example.com',
          invitedById: 'member-1',
          canApproveLegal: true,
        }),
      })
    )
  })
})

describe('validateInvitation', () => {
  it('returns valid invitation', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue(mockInvitation as never)
    const result = await validateInvitation('inv-tok-abc')
    expect(result).toEqual({ valid: true, invitation: mockInvitation })
  })

  it('returns invalid when not found', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue(null)
    const result = await validateInvitation('bad')
    expect(result).toEqual({ valid: false, reason: 'not_found' })
  })

  it('returns invalid when expired', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue({
      ...mockInvitation, expiresAt: pastDate,
    } as never)
    const result = await validateInvitation('inv-tok-abc')
    expect(result).toEqual({ valid: false, reason: 'expired' })
  })

  it('returns invalid when already accepted', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue({
      ...mockInvitation, acceptedAt: new Date(),
    } as never)
    const result = await validateInvitation('inv-tok-abc')
    expect(result).toEqual({ valid: false, reason: 'accepted' })
  })
})

describe('acceptInvitation', () => {
  it('creates WorkspaceMember and marks invitation accepted', async () => {
    jest.mocked(prisma.workspaceMember.create).mockResolvedValue({} as never)
    jest.mocked(prisma.workspaceInvitation.update).mockResolvedValue({} as never)
    await acceptInvitation('inv-1', 'ws-1', 'user-99', true)
    expect(prisma.workspaceMember.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ workspaceId: 'ws-1', userId: 'user-99', canApproveLegal: true }),
    })
    expect(prisma.workspaceInvitation.update).toHaveBeenCalledWith({
      where: { id: 'inv-1' },
      data: { acceptedAt: expect.any(Date) },
    })
  })
})
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/workspace/__tests__/invitations" 2>&1 | tail -5
```

- [ ] **Step 3: Implement invitations.ts**

```typescript
// lib/workspace/invitations.ts
import { prisma } from '@/lib/db/client'
import type { WorkspaceInvitation } from '@prisma/client'

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000

export async function createInvitation(
  workspaceId: string,
  email: string,
  invitedById: string,
  canApproveLegal = true
): Promise<WorkspaceInvitation> {
  return prisma.workspaceInvitation.create({
    data: {
      workspaceId,
      email,
      invitedById,
      canApproveLegal,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    },
  })
}

type InviteValidation =
  | { valid: true; invitation: WorkspaceInvitation }
  | { valid: false; reason: 'not_found' | 'expired' | 'accepted' }

export async function validateInvitation(token: string): Promise<InviteValidation> {
  const record = await prisma.workspaceInvitation.findUnique({ where: { token } })
  if (!record) return { valid: false, reason: 'not_found' }
  if (record.acceptedAt) return { valid: false, reason: 'accepted' }
  if (record.expiresAt < new Date()) return { valid: false, reason: 'expired' }
  return { valid: true, invitation: record }
}

export async function acceptInvitation(
  invitationId: string,
  workspaceId: string,
  userId: string,
  canApproveLegal: boolean
): Promise<void> {
  await prisma.workspaceMember.create({
    data: { workspaceId, userId, canApproveLegal, role: 'member' },
  })
  await prisma.workspaceInvitation.update({
    where: { id: invitationId },
    data: { acceptedAt: new Date() },
  })
}

export async function getPendingInvitations(workspaceId: string): Promise<WorkspaceInvitation[]> {
  return prisma.workspaceInvitation.findMany({
    where: { workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  })
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/workspace/__tests__/invitations" 2>&1 | tail -10
```

Expected: 6 tests pass.

- [ ] **Step 5: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add lib/workspace/ && git commit -m "feat: workspace invitations lib — create, validate, accept"
```

---

## Task 4: External review email notifications + tests

**Files:**
- Create: `lib/email/external-review-notifications.ts`
- Create: `lib/email/__tests__/external-review-notifications.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// lib/email/__tests__/external-review-notifications.test.ts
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
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/email/__tests__/external-review" 2>&1 | tail -5
```

- [ ] **Step 3: Implement external-review-notifications.ts**

```typescript
// lib/email/external-review-notifications.ts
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
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/email/__tests__/external-review" 2>&1 | tail -10
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add lib/email/external-review-notifications.ts lib/email/__tests__/external-review-notifications.test.ts && git commit -m "feat: external review email notifications — review link, approval, invitation"
```

---

## Task 5: Server Actions for review + invitation flows

**Files:**
- Create: `lib/legal/review-actions.ts`
- Create: `lib/legal/__tests__/review-actions.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// lib/legal/__tests__/review-actions.test.ts
import { generateReviewLink, revokeReviewLink, inviteLegalMember, approveViaToken } from '../review-actions'
import { prisma } from '@/lib/db/client'
import { createSupabaseServerClient } from '@/lib/auth/session'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    contract: { findUnique: jest.fn(), update: jest.fn() },
    workspace: { findUnique: jest.fn() },
  },
}))
jest.mock('@/lib/auth/session')
jest.mock('@/lib/legal/review-tokens', () => ({
  generateReviewToken: jest.fn().mockResolvedValue({ id: 'rt-1', token: 'tok-abc' }),
  validateReviewToken: jest.fn(),
  useReviewToken: jest.fn(),
  revokeReviewToken: jest.fn(),
}))
jest.mock('@/lib/workspace/invitations', () => ({
  createInvitation: jest.fn().mockResolvedValue({ id: 'inv-1', token: 'inv-tok' }),
}))
jest.mock('@/lib/email/external-review-notifications', () => ({
  sendReviewLinkEmail: jest.fn(),
  sendContractApprovedByExternalEmail: jest.fn(),
  sendWorkspaceInvitationEmail: jest.fn(),
}))

const mockMember = { id: 'member-1', workspaceId: 'ws-1', userId: 'user-1', role: 'admin', canApproveLegal: false }
const mockContract = { id: 'ct-1', title: 'NDA Test', workspaceId: 'ws-1', legalApprovalStatus: 'PENDING', ownerId: 'member-1' }

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createSupabaseServerClient).mockResolvedValue({
    auth: { getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }) },
  } as never)
  jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember as never)
  jest.mocked(prisma.contract.findUnique).mockResolvedValue(mockContract as never)
  jest.mocked(prisma.workspace.findUnique).mockResolvedValue({ id: 'ws-1', name: 'Acme Ltd' } as never)
})

describe('generateReviewLink', () => {
  it('returns a review URL for a valid contract', async () => {
    const result = await generateReviewLink('ct-1')
    expect(result).toHaveProperty('url')
    expect((result as { url: string }).url).toContain('tok-abc')
  })
})

describe('revokeReviewLink', () => {
  it('calls revokeReviewToken with the token id', async () => {
    const { revokeReviewToken } = await import('@/lib/legal/review-tokens')
    const result = await revokeReviewLink('rt-1', 'ct-1')
    expect(revokeReviewToken).toHaveBeenCalledWith('rt-1')
    expect(result).toBeNull()
  })
})

describe('inviteLegalMember', () => {
  it('creates invitation and returns success', async () => {
    const result = await inviteLegalMember('ct-1', 'lawyer@firm.com')
    expect(result).toBeNull()
  })
})
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/legal/__tests__/review-actions" 2>&1 | tail -5
```

- [ ] **Step 3: Implement review-actions.ts**

```typescript
// lib/legal/review-actions.ts
'use server'

import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { generateReviewToken, validateReviewToken, useReviewToken, revokeReviewToken } from '@/lib/legal/review-tokens'
import { createInvitation } from '@/lib/workspace/invitations'
import {
  sendReviewLinkEmail,
  sendContractApprovedByExternalEmail,
  sendWorkspaceInvitationEmail,
} from '@/lib/email/external-review-notifications'

type ActionError = { error: string }

async function getAuthMember() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { user: null, member: null }
  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  return { user, member }
}

export async function generateReviewLink(
  contractId: string,
  recipientEmail?: string
): Promise<{ url: string } | ActionError> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  const contract = await prisma.contract.findUnique({ where: { id: contractId } })
  if (!contract || contract.workspaceId !== member.workspaceId) return { error: 'Contract not found.' }

  try {
    const reviewToken = await generateReviewToken(contractId, member.id)
    const url = `${process.env.NEXT_PUBLIC_APP_URL}/review/${reviewToken.token}`

    if (recipientEmail) {
      const supabase = await createSupabaseServerClient()
      const { data: { user: authUser } } = await supabase.auth.getUser()
      await sendReviewLinkEmail({
        to: recipientEmail,
        contractTitle: contract.title,
        reviewUrl: url,
        senderName: authUser?.email ?? 'A Contractly user',
      }).catch(console.error)
    }

    return { url }
  } catch (e) {
    console.error('[generateReviewLink]', e)
    return { error: 'Failed to generate review link.' }
  }
}

export async function revokeReviewLink(
  tokenId: string,
  contractId: string
): Promise<null | ActionError> {
  const { member } = await getAuthMember()
  if (!member) return { error: 'Not authenticated.' }

  const contract = await prisma.contract.findUnique({ where: { id: contractId } })
  if (!contract || contract.workspaceId !== member.workspaceId) return { error: 'Contract not found.' }

  await revokeReviewToken(tokenId)
  return null
}

export async function inviteLegalMember(
  contractId: string,
  email: string
): Promise<null | ActionError> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  const contract = await prisma.contract.findUnique({ where: { id: contractId } })
  if (!contract || contract.workspaceId !== member.workspaceId) return { error: 'Contract not found.' }

  try {
    const workspace = await prisma.workspace.findUnique({ where: { id: member.workspaceId } })
    const invitation = await createInvitation(member.workspaceId, email, member.id)
    const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL}/invite/${invitation.token}`

    await sendWorkspaceInvitationEmail({
      to: email,
      workspaceName: workspace?.name ?? 'your workspace',
      inviterName: user.email ?? 'A team member',
      inviteUrl,
    }).catch(console.error)

    return null
  } catch (e) {
    console.error('[inviteLegalMember]', e)
    return { error: 'Failed to send invitation.' }
  }
}

export async function approveViaToken(token: string): Promise<null | ActionError> {
  const validation = await validateReviewToken(token)
  if (!validation.valid) {
    const messages = {
      not_found: 'This review link is invalid.',
      expired: 'This review link has expired.',
      used: 'This contract has already been reviewed.',
      revoked: 'This review link has been revoked.',
    }
    return { error: messages[validation.reason] }
  }

  const { token: tokenRecord } = validation

  try {
    await useReviewToken(tokenRecord.id)
    await prisma.contract.update({
      where: { id: tokenRecord.contractId },
      data: { legalApprovalStatus: 'APPROVED', legalApprovedAt: new Date() },
    })

    const contract = await prisma.contract.findUnique({
      where: { id: tokenRecord.contractId },
      include: { owner: { select: { userId: true } } },
    })

    if (contract) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? ''
      await sendContractApprovedByExternalEmail({
        to: contract.owner.userId,
        contractTitle: contract.title,
        contractUrl: `${appUrl}/contracts/${contract.id}`,
      }).catch(console.error)
    }

    return null
  } catch (e) {
    console.error('[approveViaToken]', e)
    return { error: 'Failed to record approval.' }
  }
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
cd /Users/dimeji/docs/Contractly && npm test -- --testPathPattern="lib/legal/__tests__/review-actions" 2>&1 | tail -10
```

Expected: 3 tests pass.

- [ ] **Step 5: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add lib/legal/review-actions.ts lib/legal/__tests__/review-actions.test.ts && git commit -m "feat: Server Actions — generateReviewLink, inviteLegalMember, approveViaToken"
```

---

## Task 6: Public /review/[token] page

**Files:**
- Create: `app/review/[token]/page.tsx`
- Create: `app/review/[token]/approve-button.tsx`

- [ ] **Step 1: Create approve-button.tsx (Client Component)**

```tsx
// app/review/[token]/approve-button.tsx
'use client'

import { useState, useTransition } from 'react'
import { approveViaToken } from '@/lib/legal/review-actions'

export default function ApproveButton({ token }: { token: string }) {
  const [isPending, startTransition] = useTransition()
  const [approved, setApproved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  if (approved) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-xl p-6 text-center">
        <p className="text-green-700 font-semibold text-lg">✓ Contract Approved</p>
        <p className="text-green-600 text-sm mt-1">The contract owner has been notified.</p>
      </div>
    )
  }

  if (confirming) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-center space-y-3">
        <p className="text-amber-800 font-medium">Confirm approval?</p>
        <p className="text-amber-700 text-sm">This action cannot be undone.</p>
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <div className="flex gap-3 justify-center">
          <button onClick={() => setConfirming(false)}
            className="text-sm border border-gray-300 rounded-lg px-4 py-2 text-gray-600 hover:bg-gray-50">
            Cancel
          </button>
          <button
            disabled={isPending}
            onClick={() => startTransition(async () => {
              const result = await approveViaToken(token)
              if (result?.error) { setError(result.error); setConfirming(false) }
              else setApproved(true)
            })}
            className="text-sm bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-medium rounded-lg px-6 py-2">
            {isPending ? 'Approving…' : 'Yes, Approve'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button onClick={() => setConfirming(true)}
        className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl px-6 py-3">
        Approve Contract
      </button>
    </div>
  )
}
```

- [ ] **Step 2: Create the public review page**

```tsx
// app/review/[token]/page.tsx
import { validateReviewToken } from '@/lib/legal/review-tokens'
import { prisma } from '@/lib/db/client'
import { getSections } from '@/lib/contracts/sections'
import ApproveButton from './approve-button'

export default async function ReviewPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const validation = await validateReviewToken(token)

  if (!validation.valid) {
    const messages = {
      not_found: 'This review link is invalid or does not exist.',
      expired: 'This review link has expired. Please ask the sender to generate a new one.',
      used: 'This contract has already been reviewed via this link.',
      revoked: 'This review link has been revoked by the sender.',
    }
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-xl border border-gray-200 p-8 text-center">
          <p className="text-gray-500 text-sm">{messages[validation.reason]}</p>
        </div>
      </div>
    )
  }

  const { token: tokenRecord } = validation
  const contract = await prisma.contract.findUnique({
    where: { id: tokenRecord.contractId },
    include: { counterparty: { select: { name: true } } },
  })

  if (!contract) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-xl border border-gray-200 p-8 text-center">
          <p className="text-gray-500 text-sm">Contract not found.</p>
        </div>
      </div>
    )
  }

  const sections = await getSections(contract.id)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <p className="text-sm font-semibold text-gray-900">Contractly</p>
        <p className="text-xs text-gray-400 mt-0.5">External Contract Review</p>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h1 className="text-xl font-semibold text-gray-900">{contract.title}</h1>
          <p className="text-sm text-gray-500 mt-1">
            {contract.category.replace(/_/g, ' ')} · {contract.counterparty.name}
          </p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <p className="text-xs text-amber-700">
            Review recommended for high-value contracts. System templates are not formally lawyer-validated.
          </p>
        </div>

        <div className="space-y-4">
          {sections.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
              <p className="text-gray-400 text-sm">No sections have been added to this contract yet.</p>
            </div>
          ) : (
            sections.map((s) => (
              <div key={s.order} className="bg-white border border-gray-200 rounded-xl p-6">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{s.name}</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{s.content}</p>
              </div>
            ))
          )}
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Your Review</h2>
          <ApproveButton token={token} />
        </div>
      </main>
    </div>
  )
}
```

- [ ] **Step 3: Verify TypeScript**

```bash
cd /Users/dimeji/docs/Contractly && npx tsc --noEmit 2>&1 | grep -v "node_modules" | grep -v "\.test\." | grep "error" | head -10
```

- [ ] **Step 4: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add app/review/ && git commit -m "feat: public /review/[token] page — external contract review with approve button"
```

---

## Task 7: Public /invite/[token] page

**Files:**
- Create: `app/invite/[token]/page.tsx`

- [ ] **Step 1: Create the invitation acceptance page**

```tsx
// app/invite/[token]/page.tsx
import { validateInvitation } from '@/lib/workspace/invitations'
import { prisma } from '@/lib/db/client'
import AcceptInviteButton from './accept-invite-button'

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const validation = await validateInvitation(token)

  if (!validation.valid) {
    const messages = {
      not_found: 'This invitation link is invalid.',
      expired: 'This invitation has expired. Please ask the workspace owner to send a new one.',
      accepted: 'This invitation has already been accepted.',
    }
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-xl border border-gray-200 p-8 text-center">
          <p className="text-gray-500 text-sm">{messages[validation.reason]}</p>
        </div>
      </div>
    )
  }

  const { invitation } = validation
  const workspace = await prisma.workspace.findUnique({ where: { id: invitation.workspaceId } })
  const inviter = await prisma.workspaceMember.findUnique({
    where: { id: invitation.invitedById },
  })

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-xl border border-gray-200 p-8 space-y-6">
        <div className="text-center">
          <p className="text-sm font-semibold text-gray-900">Contractly</p>
        </div>

        <div className="text-center space-y-2">
          <h1 className="text-xl font-semibold text-gray-900">You&apos;ve been invited</h1>
          <p className="text-sm text-gray-500">
            Join <strong>{workspace?.name ?? 'a workspace'}</strong> as a Legal Reviewer.
          </p>
          <p className="text-xs text-gray-400">
            Invited by {inviter?.userId ?? 'a team member'}
          </p>
        </div>

        <AcceptInviteButton token={token} email={invitation.email} />
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Create accept-invite-button.tsx (Client Component)**

```tsx
// app/invite/[token]/accept-invite-button.tsx
'use client'

import { useRouter } from 'next/navigation'

export default function AcceptInviteButton({
  token,
  email,
}: {
  token: string
  email: string
}) {
  const router = useRouter()

  return (
    <div className="space-y-3">
      <button
        onClick={() => router.push(`/signup?invite=${token}&email=${encodeURIComponent(email)}`)}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl px-6 py-3 text-sm"
      >
        Accept Invitation
      </button>
      <p className="text-xs text-gray-400 text-center">
        Already have an account?{' '}
        <a href={`/login?invite=${token}`} className="text-blue-600 hover:underline">Log in</a>
      </p>
    </div>
  )
}
```

**Note:** The signup/login pages will need to be updated (Task 8) to auto-accept the invitation after authentication using the `invite` query param.

- [ ] **Step 3: Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add app/invite/ && git commit -m "feat: public /invite/[token] page — workspace invitation acceptance"
```

---

## Task 8: Wire invite acceptance into signup/login + ExternalReviewPanel UI

**Files:**
- Modify: `app/(auth)/signup/page.tsx` — read `invite` param, call acceptInvitation after account creation
- Modify: `app/(auth)/login/page.tsx` — read `invite` param, call acceptInvitation after login
- Create: `components/external-review-panel.tsx` — "Share Review Link" + "Invite as Member" panel
- Modify: `app/(dashboard)/contracts/[id]/page.tsx` — add ExternalReviewPanel

### 8a: Server Action for accepting an invitation post-auth

Add to `lib/workspace/invitations.ts` (or a new `lib/workspace/invite-actions.ts`):

```typescript
// Add to lib/workspace/invitations.ts (or new invite-actions.ts)
'use server'
import { acceptInvitation, validateInvitation } from './invitations'
import { createSupabaseServerClient } from '@/lib/auth/session'

export async function acceptInvitationAction(token: string): Promise<null | { error: string }> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const validation = await validateInvitation(token)
  if (!validation.valid) return { error: 'Invalid or expired invitation.' }

  const { invitation } = validation
  if (invitation.email !== user.email) return { error: 'This invitation was sent to a different email address.' }

  await acceptInvitation(invitation.id, invitation.workspaceId, user.id, invitation.canApproveLegal)
  return null
}
```

### 8b: Update signup page to handle invite token

After successful signup, if `invite` param is present, call `acceptInvitationAction(token)` then redirect to `/dashboard`.

### 8c: Update login page to handle invite token

After successful login, if `invite` param is present, call `acceptInvitationAction(token)` then redirect to `/dashboard`.

### 8d: Create ExternalReviewPanel component

```tsx
// components/external-review-panel.tsx
'use client'

import { useState, useTransition } from 'react'
import { generateReviewLink, revokeReviewLink, inviteLegalMember } from '@/lib/legal/review-actions'
import type { ContractReviewToken } from '@prisma/client'

export default function ExternalReviewPanel({
  contractId,
  existingTokens,
}: {
  contractId: string
  existingTokens: ContractReviewToken[]
}) {
  const [isPending, startTransition] = useTransition()
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [email, setEmail] = useState('')
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteSent, setInviteSent] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [tokens, setTokens] = useState(existingTokens.filter(t => !t.revokedAt && !t.usedAt))

  function handleCopy(url: string) {
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-5">
      <h3 className="text-sm font-semibold text-gray-900">External Legal Review</h3>

      {/* Share review link */}
      <div className="space-y-2">
        <p className="text-xs text-gray-500">Share a one-time review link — no account required.</p>
        {linkError && <p className="text-xs text-red-600">{linkError}</p>}
        {generatedUrl ? (
          <div className="flex items-center gap-2">
            <input readOnly value={generatedUrl}
              className="flex-1 text-xs border border-gray-200 rounded-lg px-3 py-2 bg-gray-50 text-gray-600 truncate" />
            <button onClick={() => handleCopy(generatedUrl)}
              className="text-xs text-blue-600 border border-blue-200 rounded-lg px-3 py-2 shrink-0">
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
        ) : (
          <button
            disabled={isPending}
            onClick={() => startTransition(async () => {
              const result = await generateReviewLink(contractId)
              if ('error' in result) setLinkError(result.error)
              else { setGeneratedUrl(result.url); setLinkError(null) }
            })}
            className="w-full text-sm bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium rounded-lg px-4 py-2 disabled:opacity-60"
          >
            {isPending ? 'Generating…' : 'Generate Review Link'}
          </button>
        )}

        {tokens.length > 0 && (
          <div className="space-y-1 pt-1">
            <p className="text-xs text-gray-400">Active links:</p>
            {tokens.map(t => (
              <div key={t.id} className="flex items-center justify-between text-xs text-gray-500">
                <span>Expires {new Date(t.expiresAt).toLocaleDateString('en-NG')}</span>
                <button
                  onClick={() => startTransition(async () => {
                    await revokeReviewLink(t.id, contractId)
                    setTokens(prev => prev.filter(tok => tok.id !== t.id))
                  })}
                  className="text-red-500 hover:text-red-700"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-gray-100" />

      {/* Invite as member */}
      <div className="space-y-2">
        <p className="text-xs text-gray-500">Invite a lawyer to join your workspace as a Legal Reviewer.</p>
        {inviteError && <p className="text-xs text-red-600">{inviteError}</p>}
        {inviteSent ? (
          <p className="text-xs text-green-600">✓ Invitation sent to {email}</p>
        ) : (
          <div className="flex gap-2">
            <input
              type="email"
              placeholder="lawyer@firm.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="flex-1 text-xs border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              disabled={isPending || !email.includes('@')}
              onClick={() => startTransition(async () => {
                const result = await inviteLegalMember(contractId, email)
                if (result?.error) setInviteError(result.error)
                else { setInviteSent(true); setInviteError(null) }
              })}
              className="text-xs bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium rounded-lg px-4 py-2 shrink-0"
            >
              {isPending ? '…' : 'Invite'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
```

### 8e: Add ExternalReviewPanel to contract detail page

In `app/(dashboard)/contracts/[id]/page.tsx`, fetch `reviewTokens` on the contract and pass them to `ExternalReviewPanel` rendered in the sidebar or below the status panel.

- [ ] **Step: Commit when all wired up**

```bash
cd /Users/dimeji/docs/Contractly && git add app/\(auth\)/ components/external-review-panel.tsx app/\(dashboard\)/contracts/\[id\]/ lib/workspace/ && git commit -m "feat: ExternalReviewPanel, invite acceptance on signup/login"
```

---

## Task 9: Settings → Team page

**Files:**
- Create: `app/(dashboard)/settings/team/page.tsx`

```tsx
// app/(dashboard)/settings/team/page.tsx
import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getPendingInvitations } from '@/lib/workspace/invitations'

export default async function TeamSettingsPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) notFound()

  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: member.workspaceId },
    orderBy: { createdAt: 'asc' },
  })

  const pendingInvitations = await getPendingInvitations(member.workspaceId)

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-gray-900 mb-2">Team</h1>
        <p className="text-sm text-gray-500">Manage workspace members and pending invitations.</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
        {members.map(m => (
          <div key={m.id} className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="text-sm text-gray-900">{m.userId}</p>
              <p className="text-xs text-gray-400 mt-0.5">{m.role}{m.canApproveLegal ? ' · Legal Approver' : ''}</p>
            </div>
          </div>
        ))}
      </div>

      {pendingInvitations.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-gray-800 mb-3">Pending Invitations</h2>
          <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
            {pendingInvitations.map(inv => (
              <div key={inv.id} className="flex items-center justify-between px-5 py-4">
                <div>
                  <p className="text-sm text-gray-900">{inv.email}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Expires {new Date(inv.expiresAt).toLocaleDateString('en-NG')}
                  </p>
                </div>
                <span className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded-full">Pending</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Commit**

```bash
cd /Users/dimeji/docs/Contractly && git add app/\(dashboard\)/settings/team/ && git commit -m "feat: /settings/team page — members list + pending invitations"
```

---

## Final: Full test run + build

- [ ] **Run all tests**

```bash
cd /Users/dimeji/docs/Contractly && npm test 2>&1 | tail -10
```

Expected: all tests pass.

- [ ] **Production build**

```bash
cd /Users/dimeji/docs/Contractly && npm run build 2>&1 | tail -20
```

Expected: all routes build cleanly including `/review/[token]` and `/invite/[token]`.

- [ ] **Commit if clean**

```bash
cd /Users/dimeji/docs/Contractly && git add -A && git commit -m "chore: all tests green, build clean — external legal review complete"
```
