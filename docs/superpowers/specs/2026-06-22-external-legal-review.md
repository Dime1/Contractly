# External Legal Review
**Date:** 2026-06-22
**Status:** Approved for implementation
**PRD Reference:** Module 6 (adapted) — no lawyer marketplace; collaboration with lawyers the business already knows

---

## 1. Overview

Businesses need to involve external lawyers in contract review without building a marketplace. Two options are supported:

1. **Shareable review link** — generate a secure token link for a specific contract. The external lawyer opens it with no account required, reads all sections, and approves. No workspace membership needed.

2. **Invite as legal member** — invite the external lawyer by email. They create an account, join the workspace as a `WorkspaceMember` with `canApproveLegal = true`, and use the existing `/lawyer` review queue for all future contracts.

Both options coexist. A business can use one or both for the same contract.

---

## 2. User Flows

### 2.1 Shareable Review Link

```
Contract detail / section editor
  → Click "Share for External Review"
  → Modal: copy link (expires 7 days) + optional note to reviewer
  → External lawyer opens /review/[token] (no auth required)
  → Reads all sections (read-only)
  → Clicks "Approve Contract" → confirmation dialog
  → Token marked used, legalApprovalStatus → APPROVED
  → Contract owner notified by email
```

**Expired token:** "This review link has expired. Please ask the contract owner to generate a new one."

**Used token:** "This contract has already been reviewed via this link."

**Revocation:** The business can revoke an unused token from the contract detail page before it is used.

### 2.2 Invite as Legal Member

```
Contract detail OR Settings → Team
  → Click "Invite Legal Reviewer"
  → Enter email address
  → System sends invitation email with /invite/[token] link (expires 7 days)
  → External lawyer opens link
      ↳ No account → signup form pre-filled with email → on signup: accept invite
      ↳ Has account → "Accept Invitation" button → accept invite
  → WorkspaceMember created: canApproveLegal = true, role = "member"
  → Lawyer appears in /lawyer queue for contracts assigned to them
  → Inviter notified when invitation is accepted
```

**Expired invitation:** "This invitation has expired. Please ask the workspace owner to send a new one."

**Already accepted:** "This invitation has already been accepted."

---

## 3. Data Model

### 3.1 New Tables

**`ContractReviewToken`**
One token per shareable link. A contract can have multiple tokens (e.g. resend if lawyer loses the email).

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
  createdBy WorkspaceMember @relation(fields: [createdById], references: [id])

  @@index([token])
  @@index([contractId])
  @@map("contract_review_tokens")
}
```

**`WorkspaceInvitation`**
One pending invitation per email per workspace (unique constraint).

```prisma
model WorkspaceInvitation {
  id              String    @id @default(cuid())
  workspaceId     String    @map("workspace_id")
  email           String
  canApproveLegal Boolean   @default(true)  @map("can_approve_legal")
  token           String    @unique @default(cuid())
  invitedById     String    @map("invited_by_id")
  acceptedAt      DateTime? @map("accepted_at")
  expiresAt       DateTime  @map("expires_at")
  createdAt       DateTime  @default(now()) @map("created_at")

  workspace Workspace       @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  invitedBy WorkspaceMember @relation(fields: [invitedById], references: [id])

  @@unique([workspaceId, email])
  @@index([token])
  @@map("workspace_invitations")
}
```

### 3.2 Changes to Existing Models

**`Contract`** — add relation:
```prisma
  reviewTokens ContractReviewToken[]
```

**`Workspace`** — add relation:
```prisma
  invitations WorkspaceInvitation[]
```

**`WorkspaceMember`** — add relation:
```prisma
  reviewTokensCreated ContractReviewToken[]
  invitationsSent     WorkspaceInvitation[]
```

---

## 4. Public Pages

### 4.1 `/review/[token]` — External review page (no auth required)

- Validates token (exists, not expired, not used, not revoked)
- Displays: contract title, category, counterparty name, all sections (read-only)
- Legal disclaimer banner: *"This document is provided for review purposes. Contractly system templates are not formally lawyer-validated."*
- **Approve Contract** button → confirmation dialog ("Are you sure you want to approve [title]?") → POST to Server Action
- On approval: token `usedAt` set, `legalApprovalStatus` → `APPROVED`, `legalApprovedAt` set, email sent to contract owner

### 4.2 `/invite/[token]` — Workspace invitation acceptance page (no auth required)

- Validates token (exists, not expired, not accepted)
- Displays: workspace name, inviter name, role (Legal Reviewer)
- **Accept Invitation** button
  - If not logged in → redirect to `/signup?invite=[token]` — signup form pre-fills email, on account creation invitation is accepted automatically
  - If logged in → accept immediately
- On accept: `WorkspaceMember` created (`canApproveLegal: true`), `acceptedAt` set, inviter notified

---

## 5. UI Additions

### 5.1 Contract detail / section editor — "External Review" panel

Appears on the contract detail page (new tab or sidebar section) and on the section editor. Shows:

- Current `legalApprovalStatus` badge
- **Share Review Link** button → opens "Generate Review Link" modal
  - Modal shows the generated link with a copy button
  - Lists active tokens (not expired, not used, not revoked) with "Revoke" option
- **Invite as Legal Member** button → opens "Invite Legal Reviewer" modal
  - Email input + "Send Invitation" button
  - Shows pending invitations

### 5.2 Settings → Team page (`/settings/team`)

- Lists current workspace members with their roles and `canApproveLegal` status
- Lists pending invitations (email, sent date, expiry) with "Resend" and "Cancel" options
- **Invite Legal Reviewer** button (same modal as above)

---

## 6. Email Notifications

| Trigger | Recipient | Content |
|---|---|---|
| Review link generated | External lawyer (if email provided) | Link + contract title |
| Contract approved via token | Contract owner | Approval confirmation + contract link |
| Workspace invitation sent | Invitee | Invitation link + workspace name |
| Invitation accepted | Inviter | "X has joined your workspace" |

---

## 7. Security

- Tokens are `cuid()` — 25-character random strings, not guessable
- Tokens expire after 7 days
- Tokens are single-use (once `usedAt` is set, the route shows "already reviewed")
- Tokens can be revoked by the contract owner before use
- The `/review/[token]` page reveals only contract title, category, counterparty name, and sections — no workspace name, owner identity, or internal metadata
- Invitations are scoped to the email address — a different user cannot accept another person's invitation (email verified on signup)

---

## 8. Out of Scope

- Commenting or annotation on sections (read + approve only)
- Multiple required approvers per contract
- Rejection flow (approver can only approve, not formally reject — they simply don't click Approve)
- Editing sections via the review link (read-only)
- Revoking accepted workspace memberships (separate member management)
- The Lawyer Review Network marketplace (Module 6 from PRD) — explicitly deferred
