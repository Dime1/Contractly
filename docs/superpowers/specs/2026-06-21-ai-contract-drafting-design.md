# AI-Assisted Contract Drafting + Internal Legal Approval
**Date:** 2026-06-21
**Status:** Approved for implementation
**PRD Reference:** Module 2 (AI-Assisted Drafting), Module 9 (Team & Permissions — partial)

---

## 1. Overview

This module adds AI-assisted contract drafting to Contractly, with an internal legal approval gate before a contract is considered ready for use. It is the first post-MVP-1 feature and builds directly on top of the existing contract lifecycle engine.

The legal approval step is a **readiness flag** — separate from the existing lifecycle status state machine. Approving a contract does not make it Active; the user still controls lifecycle transitions via the existing flow.

---

## 2. User Flow

### 2.1 Starting a New Contract

Before the existing metadata form, users choose a starting point:

| Starting Point | Description |
|---|---|
| **System Template** | Pick a pre-built template for the contract category. Sections are pre-populated with standard Nigerian-law language. |
| **Upload Your Own** | Upload a PDF or Word doc as a reference attachment. Sections start empty; user fills them in manually. |
| **AI Generate** | Answer a structured questionnaire + optional free-text field. Claude generates each section. |

All three paths converge on the same **section editor** — the contract rendered as named cards, each with an editable text area.

### 2.2 Legal Approval Gate

Contracts are saveable as works-in-progress at any point — there is no forced linear progression. The legal review gate is triggered only when the user explicitly clicks **"Submit for Legal Review"** (or completes editing in a "not required" category, where approval is automatic).

When the user triggers submission, the system checks the `WorkflowRule` for that contract category:

**Legal approval NOT required:**
```
Section editor → Legally Approved (automatic) → Download PDF / progress lifecycle
```

**Legal approval required (standard path):**
```
Section editor → Submit for Legal Review → Approver edits + Approves → Legally Approved → Download PDF / progress lifecycle
```

**Legal approval required (override requested):**
```
Section editor → Request Approval Waiver (with reason) → Admin approves/denies
  ↳ Approved → Legally Approved (skipped)
  ↳ Denied   → Must go through legal review
```

### 2.3 Legal Approver Experience

The legal approver sees a dedicated view listing contracts pending their review. They can:
- Read all sections
- Edit any section inline (same text area UI as the drafter)
- Click **Approve**

On approval:
- `legalApprovalStatus` → `APPROVED`
- `legalApprovedAt` → timestamp
- Drafter is notified in-app + email
- Lifecycle `status` is not touched — remains `DRAFT` (or whatever it was)

---

## 3. Data Model

### 3.1 New Tables

**`ContractSection`**
Stores the actual contract content as ordered named sections.
```prisma
model ContractSection {
  id         String   @id @default(cuid())
  contractId String
  contract   Contract @relation(fields: [contractId], references: [id], onDelete: Cascade)
  order      Int
  name       String
  content    String   @db.Text
  updatedAt  DateTime @updatedAt
}
```

**`SystemTemplate`**
Pre-built templates per category, seeded at migration time.
```prisma
model SystemTemplate {
  id       String           @id @default(cuid())
  name     String
  category ContractCategory
  sections Json             // [{order: Int, name: String, content: String}]
}
```

**`WorkflowRule`**
Admin-configured legal approval requirements per category, per workspace.
```prisma
model WorkflowRule {
  id                    String           @id @default(cuid())
  workspaceId           String
  workspace             Workspace        @relation(fields: [workspaceId], references: [id])
  category              ContractCategory
  requiresLegalApproval Boolean          @default(false)

  @@unique([workspaceId, category])
}
```

**`LegalOverrideRequest`**
Tracks per-contract override requests.
```prisma
model LegalOverrideRequest {
  id            String               @id @default(cuid())
  contractId    String               @unique
  contract      Contract             @relation(fields: [contractId], references: [id])
  requestedById String
  requestedBy   WorkspaceMember      @relation("OverrideRequester", fields: [requestedById], references: [id])
  reason        String               @db.Text
  status        OverrideStatus       @default(PENDING)
  reviewedById  String?
  reviewedBy    WorkspaceMember?     @relation("OverrideReviewer", fields: [reviewedById], references: [id])
  reviewedAt    DateTime?
  createdAt     DateTime             @default(now())
}

enum OverrideStatus {
  PENDING
  APPROVED
  DENIED
}
```

### 3.2 Changes to Existing Models

**`Contract`** — add drafting fields:
```prisma
// New fields
startingPoint      DraftingStartingPoint @default(AI_GENERATED)
systemTemplateId   String?
legalApprovalStatus LegalApprovalStatus  @default(NOT_REQUIRED)
legalApproverId    String?               // references WorkspaceMember
legalApprovedAt    DateTime?

enum DraftingStartingPoint {
  SYSTEM_TEMPLATE
  USER_TEMPLATE
  AI_GENERATED
}

enum LegalApprovalStatus {
  NOT_REQUIRED
  PENDING
  APPROVED
}
```

**`WorkspaceMember`** — add lightweight legal approver flag:
```prisma
canApproveLegal Boolean @default(false)
```
Set by workspace admin. Avoids pulling in full Module 9 role system prematurely.

---

## 4. AI Generation

### 4.1 Questionnaire

**Common fields (all categories):**
- Party 1: name, role, address
- Party 2 (counterparty): name, role, address
- Effective date
- Term / duration or end date
- Contract value (naira)
- Governing law (default: Nigerian law)
- Notice period
- Key obligations (free text)
- Special terms (free text)

**Category-specific fields (added dynamically):**

| Category | Additional Fields |
|---|---|
| Employment | Job title, probation period, salary, leave entitlement |
| Lease/Tenancy | Property address, rent amount, deposit |
| NDA | Confidentiality period, permitted disclosures |
| Loan/Financing | Principal amount, interest rate, repayment schedule |
| All others | None beyond common fields |

### 4.2 Claude Integration

The questionnaire answers are sent to Claude via a **Server Action**. Claude is called with:
- A system prompt providing Nigerian law context and section-generation instructions
- A strict instruction never to invent parties, dates, or values not provided by the user
- A tool definition (structured output) requiring this exact response shape:

```json
{
  "sections": [
    { "order": 1, "name": "Parties", "content": "..." },
    { "order": 2, "name": "Term", "content": "..." }
  ]
}
```

Structured output (tool use) is used — not free-form text — to guarantee reliable parsing into `ContractSection` records.

### 4.3 Generation UX

Contract generation can take 10–20 seconds. Because structured output (tool use) returns all sections in a single response, true section-by-section streaming is not available. Instead, the UI shows an animated progress indicator while Claude generates, then renders all sections at once when the response is complete. A loading skeleton per section card communicates that content is on its way.

### 4.4 Per-Section AI Assist

Available on all three starting paths. Each section card has an **"AI-improve this section"** button that sends the current section content + contract context to Claude and replaces the content with Claude's improved version. The user can undo if they prefer the original.

---

## 5. System Templates

### 5.1 Coverage

One template per contract category at launch — 9 templates total:
Vendor/Supplier, Client/Customer, NDA, Employment, Lease/Tenancy, Loan/Financing, Distribution/Reseller, Partnership/JV, Contractor/Freelancer.

### 5.2 Section Structure

**Common core (all templates):**
Parties → Recitals → Term → Obligations → Payment → Termination → Governing Law → Dispute Resolution → Special Provisions

**Category-specific additions:**

| Category | Extra Sections |
|---|---|
| Employment | Position & Duties, Probation Period, Benefits & Leave, IP Assignment |
| NDA | Definition of Confidential Information, Permitted Disclosures, Confidentiality Duration |
| Lease/Tenancy | Property Description, Rent & Deposit, Maintenance Responsibilities |
| Loan/Financing | Principal & Interest Rate, Repayment Schedule, Default & Remedies |

### 5.3 Template Content

Sections ship with standard Nigerian-law language drafted with Claude and reviewed for reasonableness. These are **not formally lawyer-validated** — the UI displays a notice on all system-template-based drafts: *"Review recommended for high-value contracts."* Formal lawyer validation is deferred to when the Lawyer Review Network (Module 6) is built.

### 5.4 Storage

Templates are seeded into the `SystemTemplate` table via a seed script at migration time — not hardcoded in application code. Updates do not require a code deploy.

---

## 6. PDF Export

### 6.1 Availability

The download button is present at any stage (draft, pending review, or approved). The PDF footer reflects the current approval state.

### 6.2 Generation

A **Server Action** generates the PDF using `@react-pdf/renderer`. Puppeteer is ruled out — the headless Chrome binary exceeds Vercel Function size limits.

### 6.3 PDF Structure

```
[Contract Title]
[Category] · [Counterparty] · Generated [Date]
─────────────────────────────────────────────
[Section Name]
[Section Content]

[Section Name]
[Section Content]
...
─────────────────────────────────────────────
Footer (one of):
  "Legally Approved on [date] by [name]"
  "Draft — Pending Legal Review"
  "Draft — Legal Review Not Required"

[Light Contractly branding]
```

### 6.4 Limitation

Section content is plain text (Approach 1). `@react-pdf/renderer` does not support rich formatting within section content (bold, tables, bullet points). This is not a constraint given the plain-text section model.

---

## 7. Notifications

Two notification triggers, delivered in-app + email (via existing Resend integration):

| Event | Recipient |
|---|---|
| Contract submitted for legal review | Assigned legal approver |
| Legal approval granted | Contract drafter/owner |
| Override request submitted | Workspace admin |
| Override request approved/denied | Requesting user |

---

## 8. Out of Scope for This Module

- **OCR / AI extraction of uploaded documents** — deferred (explicitly decided)
- **Bulk upload** — deferred (one file at a time)
- **WhatsApp notifications** — deferred (explicitly decided)
- **External lawyer review (Module 6)** — deferred
- **Full team & permissions (Module 9)** — `canApproveLegal` flag is the only permissions addition; full role-based access control is deferred
- **Formal lawyer validation of system templates** — deferred to Module 6

---

## 9. Key Decisions & Rationale

| Decision | Rationale |
|---|---|
| Structured sections, not rich text editor | Avoids editor complexity; maps cleanly to questionnaire flow; can evolve to rich text later |
| `@react-pdf/renderer` over Puppeteer | Puppeteer binary too large for Vercel Functions |
| `canApproveLegal` flag over full roles | Full Module 9 permissions deferred; flag is the minimum needed to ship the approval workflow |
| Structured output (tool use) for Claude | Guarantees parseable JSON — free-form text generation is unreliable for section extraction |
| Templates seeded in DB, not hardcoded | Content can be updated without a code deploy |
| `legalApprovalStatus` separate from `status` | Legal readiness is not the same as lifecycle status; keeping them separate preserves the existing state machine |
