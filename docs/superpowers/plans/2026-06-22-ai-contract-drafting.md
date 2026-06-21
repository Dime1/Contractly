# AI-Assisted Contract Drafting + Internal Legal Approval Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add AI-assisted contract drafting with structured sections and an internal legal approval gate to Contractly.

**Architecture:** Contracts are created from one of three starting points (system template, user-uploaded file, or AI generation via Claude structured output), then edited as named section cards. A `WorkflowRule` table controls whether each contract category requires internal legal approval before the contract is considered ready; overrides are requestable per-contract with admin approval.

**Tech Stack:** Next.js 16 App Router, Prisma 6, Vercel AI SDK (`ai` + `@ai-sdk/anthropic`), Claude claude-sonnet-4-6, `@react-pdf/renderer`, Resend, Supabase, Jest (TDD)

**Spec:** `docs/superpowers/specs/2026-06-21-ai-contract-drafting-design.md`

---

## File Map

**New files:**
- `prisma/seed-templates.ts` — seeds SystemTemplate rows for all 9 categories
- `lib/ai/generate-contract.ts` — calls Claude via generateObject, returns sections
- `lib/ai/__tests__/generate-contract.test.ts`
- `lib/workflow/rules.ts` — WorkflowRule queries (requiresLegalApproval, upsertRule)
- `lib/workflow/__tests__/rules.test.ts`
- `lib/contracts/sections.ts` — ContractSection CRUD (getSections, saveSections, improveSection)
- `lib/contracts/__tests__/sections.test.ts`
- `lib/legal/approval.ts` — approval state transitions (submitForReview, approve, requestOverride, reviewOverride)
- `lib/legal/__tests__/approval.test.ts`
- `lib/email/legal-notifications.ts` — Resend email senders for legal workflow events
- `lib/email/__tests__/legal-notifications.test.ts`
- `lib/contracts/drafting-actions.ts` — Server Actions for the drafting flow
- `lib/contracts/__tests__/drafting-actions.test.ts`
- `app/(dashboard)/contracts/[id]/questionnaire/page.tsx` — AI questionnaire page
- `app/(dashboard)/contracts/[id]/edit/page.tsx` — section editor page
- `app/(dashboard)/drafting/page.tsx` — in-progress drafts list
- `app/(dashboard)/lawyer/page.tsx` — legal review queue
- `app/(dashboard)/settings/workflow/page.tsx` — admin WorkflowRule config
- `app/api/contracts/[id]/pdf/route.ts` — PDF download route handler

**Modified files:**
- `prisma/schema.prisma` — new models + Contract/WorkspaceMember fields
- `app/(dashboard)/contracts/new/page.tsx` — prepend starting-point picker step
- `app/(dashboard)/contracts/[id]/page.tsx` — add sections display + legal status UI
- `lib/contracts/actions.ts` — update createContract to accept startingPoint

---

## Task 1: Install new dependencies

**Files:**
- Modify: `package.json` (via npm install)
- Modify: `.env` (add ANTHROPIC_API_KEY placeholder)

- [ ] **Step 1: Install packages**

```bash
npm install ai @ai-sdk/anthropic zod @react-pdf/renderer
```

Expected: no peer dependency errors. `package.json` gains four new entries under `dependencies`.

- [ ] **Step 2: Add env var placeholder**

Open `.env` and add:
```
ANTHROPIC_API_KEY=
```

- [ ] **Step 3: Add env var to Vercel**

```bash
vercel env add ANTHROPIC_API_KEY
```

Select: Production, Preview, Development. Paste the Anthropic API key when prompted.

- [ ] **Step 4: Pull updated env locally**

```bash
vercel env pull .env.local --yes
```

- [ ] **Step 5: Verify imports resolve**

```bash
node -e "require('@ai-sdk/anthropic'); require('ai'); require('zod'); require('@react-pdf/renderer'); console.log('ok')"
```

Expected: prints `ok` with no errors.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json .env
git commit -m "chore: install ai, @ai-sdk/anthropic, zod, @react-pdf/renderer"
```

---

## Task 2: Prisma schema — new models + field additions

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Add new enums to schema.prisma**

After the existing `CounterpartyRole` enum, insert:

```prisma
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

enum OverrideStatus {
  PENDING
  APPROVED
  DENIED
}
```

- [ ] **Step 2: Add new fields to Contract model**

Inside the `Contract` model, after `updatedAt`, add:

```prisma
  startingPoint        DraftingStartingPoint  @default(AI_GENERATED) @map("starting_point")
  systemTemplateId     String?                @map("system_template_id")
  legalApprovalStatus  LegalApprovalStatus    @default(NOT_REQUIRED) @map("legal_approval_status")
  legalApproverId      String?                @map("legal_approver_id")
  legalApprovedAt      DateTime?              @map("legal_approved_at")
```

And add these relations to the Contract model (after `reminders Reminder[]`):

```prisma
  sections             ContractSection[]
  legalApprover        WorkspaceMember?       @relation("LegalApprover", fields: [legalApproverId], references: [id])
  legalOverrideRequest LegalOverrideRequest?
```

- [ ] **Step 3: Add new fields to WorkspaceMember model**

Inside `WorkspaceMember`, after `role String`:

```prisma
  canApproveLegal Boolean @default(false) @map("can_approve_legal")
```

And add these relations (after `ownedContracts Contract[]`):

```prisma
  legalReviewQueue  Contract[]              @relation("LegalApprover")
  overrideRequests  LegalOverrideRequest[]  @relation("OverrideRequester")
  overrideReviews   LegalOverrideRequest[]  @relation("OverrideReviewer")
```

- [ ] **Step 4: Add WorkflowRule to Workspace model**

Inside `Workspace`, after `counterparties Counterparty[]`:

```prisma
  workflowRules WorkflowRule[]
```

- [ ] **Step 5: Add four new models at the bottom of schema.prisma**

```prisma
model ContractSection {
  id         String   @id @default(cuid())
  contractId String   @map("contract_id")
  order      Int
  name       String
  content    String   @db.Text
  updatedAt  DateTime @updatedAt @map("updated_at")

  contract   Contract @relation(fields: [contractId], references: [id], onDelete: Cascade)

  @@index([contractId])
  @@map("contract_sections")
}

model SystemTemplate {
  id       String           @id @default(cuid())
  name     String
  category ContractCategory
  sections Json

  @@unique([category])
  @@map("system_templates")
}

model WorkflowRule {
  id                    String           @id @default(cuid())
  workspaceId           String           @map("workspace_id")
  category              ContractCategory
  requiresLegalApproval Boolean          @default(false) @map("requires_legal_approval")

  workspace             Workspace        @relation(fields: [workspaceId], references: [id], onDelete: Cascade)

  @@unique([workspaceId, category])
  @@index([workspaceId])
  @@map("workflow_rules")
}

model LegalOverrideRequest {
  id            String          @id @default(cuid())
  contractId    String          @unique @map("contract_id")
  requestedById String          @map("requested_by_id")
  reason        String          @db.Text
  status        OverrideStatus  @default(PENDING)
  reviewedById  String?         @map("reviewed_by_id")
  reviewedAt    DateTime?       @map("reviewed_at")
  createdAt     DateTime        @default(now()) @map("created_at")

  contract      Contract         @relation(fields: [contractId], references: [id], onDelete: Cascade)
  requestedBy   WorkspaceMember  @relation("OverrideRequester", fields: [requestedById], references: [id])
  reviewedBy    WorkspaceMember? @relation("OverrideReviewer", fields: [reviewedById], references: [id])

  @@index([contractId])
  @@map("legal_override_requests")
}
```

- [ ] **Step 6: Run migration**

```bash
npx prisma migrate dev --name add_ai_drafting_and_legal_approval
```

Expected: migration created and applied, Prisma client regenerated.

- [ ] **Step 7: Verify build still passes**

```bash
npm run build
```

Expected: no TypeScript errors.

- [ ] **Step 8: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/
git commit -m "feat: add ContractSection, SystemTemplate, WorkflowRule, LegalOverrideRequest to schema"
```

---

## Task 3: System template seed data

**Files:**
- Create: `prisma/seed-templates.ts`

- [ ] **Step 1: Create the seed file**

```typescript
// prisma/seed-templates.ts
// Run: npx tsx prisma/seed-templates.ts
import { PrismaClient } from '@prisma/client'
import type { ContractCategory } from '@prisma/client'
import { config } from 'dotenv'

config({ path: '.env.local' })

const prisma = new PrismaClient()

type SectionDef = { order: number; name: string; content: string }

const commonSections = (extra: SectionDef[] = []): SectionDef[] => [
  {
    order: 1,
    name: 'Parties',
    content:
      'This Agreement is entered into between [PARTY 1 NAME], a company incorporated under the laws of the Federal Republic of Nigeria ("Company"), and [PARTY 2 NAME] ("Counterparty"), collectively referred to as "the Parties".',
  },
  {
    order: 2,
    name: 'Recitals',
    content:
      'WHEREAS, the Company desires to engage the Counterparty on the terms and conditions set forth herein, and the Counterparty agrees to provide services/goods on those terms.',
  },
  {
    order: 3,
    name: 'Term',
    content:
      'This Agreement shall commence on [EFFECTIVE DATE] and continue for a period of [DURATION], unless earlier terminated in accordance with the provisions herein.',
  },
  {
    order: 4,
    name: 'Obligations',
    content:
      '[DESCRIBE KEY OBLIGATIONS OF EACH PARTY]. Each Party shall perform its obligations with due care and in accordance with applicable Nigerian law and good industry practice.',
  },
  {
    order: 5,
    name: 'Payment',
    content:
      'In consideration of the services/goods provided, the Company shall pay the Counterparty the sum of ₦[AMOUNT] in accordance with the payment schedule agreed by the Parties. All amounts are exclusive of applicable taxes.',
  },
  ...extra,
  {
    order: 6 + extra.length,
    name: 'Termination',
    content:
      'Either Party may terminate this Agreement by giving [NOTICE PERIOD] days written notice to the other Party. Either Party may terminate immediately for material breach that remains uncured for 14 days after written notice.',
  },
  {
    order: 7 + extra.length,
    name: 'Governing Law',
    content:
      'This Agreement shall be governed by and construed in accordance with the laws of the Federal Republic of Nigeria.',
  },
  {
    order: 8 + extra.length,
    name: 'Dispute Resolution',
    content:
      'Any dispute arising out of or relating to this Agreement shall first be resolved by good-faith negotiation. If unresolved within 30 days, either Party may refer the dispute to arbitration under the Arbitration and Conciliation Act (Cap A18, Laws of the Federation of Nigeria 2004).',
  },
  {
    order: 9 + extra.length,
    name: 'Special Provisions',
    content:
      '[INSERT ANY ADDITIONAL TERMS, CONDITIONS, OR SPECIAL ARRANGEMENTS AGREED BY THE PARTIES].',
  },
]

const TEMPLATES: { name: string; category: ContractCategory; sections: SectionDef[] }[] = [
  {
    name: 'Vendor / Supplier Agreement',
    category: 'VENDOR_SUPPLIER',
    sections: commonSections(),
  },
  {
    name: 'Client / Customer Agreement',
    category: 'CLIENT_CUSTOMER',
    sections: commonSections(),
  },
  {
    name: 'Non-Disclosure Agreement',
    category: 'NDA',
    sections: commonSections([
      {
        order: 6,
        name: 'Definition of Confidential Information',
        content:
          '"Confidential Information" means any technical, financial, commercial, or other information disclosed by one Party to the other, whether in writing, orally, or otherwise, that is designated as confidential or that reasonably should be understood to be confidential given the nature of the information.',
      },
      {
        order: 7,
        name: 'Permitted Disclosures',
        content:
          'Confidential Information may be disclosed only to employees or advisors who have a need to know and are bound by confidentiality obligations no less restrictive than those in this Agreement. Disclosure required by law is permitted provided the receiving Party gives prompt written notice to the disclosing Party.',
      },
      {
        order: 8,
        name: 'Confidentiality Duration',
        content:
          'The obligations of confidentiality shall survive the termination of this Agreement and continue for a period of [CONFIDENTIALITY PERIOD] years from the date of disclosure of each item of Confidential Information.',
      },
    ]),
  },
  {
    name: 'Employment Agreement',
    category: 'EMPLOYMENT',
    sections: commonSections([
      {
        order: 6,
        name: 'Position & Duties',
        content:
          'The Employee is engaged in the position of [JOB TITLE] and shall perform such duties as are consistent with that position and as may be assigned by the Company from time to time.',
      },
      {
        order: 7,
        name: 'Probation Period',
        content:
          'The Employee shall serve a probation period of [PROBATION MONTHS] months. During this period, either Party may terminate this Agreement by giving [NOTICE] days written notice.',
      },
      {
        order: 8,
        name: 'Benefits & Leave',
        content:
          'The Employee is entitled to [ANNUAL LEAVE DAYS] days of paid annual leave per year, sick leave in accordance with Nigerian law, and such other benefits as the Company may specify in its HR policy.',
      },
      {
        order: 9,
        name: 'IP Assignment',
        content:
          'All intellectual property created by the Employee in the course of employment shall be the exclusive property of the Company. The Employee hereby assigns to the Company all right, title, and interest in such intellectual property.',
      },
    ]),
  },
  {
    name: 'Contractor / Freelancer Agreement',
    category: 'CONTRACTOR_FREELANCER',
    sections: commonSections(),
  },
  {
    name: 'Lease / Tenancy Agreement',
    category: 'LEASE_TENANCY',
    sections: commonSections([
      {
        order: 6,
        name: 'Property Description',
        content:
          'The Landlord agrees to let and the Tenant agrees to take the premises situated at [PROPERTY ADDRESS] ("the Property") for the term and at the rent hereinafter reserved.',
      },
      {
        order: 7,
        name: 'Rent & Deposit',
        content:
          'The Tenant shall pay rent of ₦[RENT AMOUNT] per [PERIOD] in advance. A security deposit of ₦[DEPOSIT AMOUNT] shall be paid upon execution and refunded within 30 days of vacation, less any deductions for damages beyond fair wear and tear.',
      },
      {
        order: 8,
        name: 'Maintenance Responsibilities',
        content:
          'The Tenant shall keep the Property in good repair and condition. Structural repairs and maintenance of major systems (roof, plumbing, electrical) shall be the responsibility of the Landlord unless caused by the Tenant\'s negligence.',
      },
    ]),
  },
  {
    name: 'Loan / Financing Agreement',
    category: 'LOAN_FINANCING',
    sections: commonSections([
      {
        order: 6,
        name: 'Principal & Interest Rate',
        content:
          'The Lender agrees to lend to the Borrower the principal sum of ₦[PRINCIPAL AMOUNT] ("the Loan") at an annual interest rate of [INTEREST RATE]%, calculated on the outstanding balance.',
      },
      {
        order: 7,
        name: 'Repayment Schedule',
        content:
          'The Borrower shall repay the Loan in [NUMBER] equal instalments of ₦[INSTALMENT AMOUNT] each, commencing on [FIRST REPAYMENT DATE] and continuing on the same date of each subsequent [PERIOD].',
      },
      {
        order: 8,
        name: 'Default & Remedies',
        content:
          'The Loan shall become immediately due and payable upon the Borrower\'s failure to make any payment within 14 days of its due date, insolvency, or any other material breach of this Agreement. The Lender shall be entitled to recover reasonable costs of enforcement.',
      },
    ]),
  },
  {
    name: 'Distribution / Reseller Agreement',
    category: 'DISTRIBUTION_RESELLER',
    sections: commonSections(),
  },
  {
    name: 'Partnership / JV Agreement',
    category: 'PARTNERSHIP_JV',
    sections: commonSections(),
  },
]

async function main() {
  let created = 0
  let skipped = 0
  for (const t of TEMPLATES) {
    const existing = await prisma.systemTemplate.findUnique({ where: { category: t.category } })
    if (existing) {
      skipped++
      console.log(`  skip ${t.name} (already exists)`)
      continue
    }
    await prisma.systemTemplate.create({
      data: { name: t.name, category: t.category, sections: t.sections },
    })
    console.log(`  ✓ ${t.name}`)
    created++
  }
  console.log(`\nDone. Created ${created}, skipped ${skipped}.`)
}

main()
  .catch(e => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
```

- [ ] **Step 2: Run the seed**

```bash
npx tsx prisma/seed-templates.ts
```

Expected: 9 templates created, each logged with ✓.

- [ ] **Step 3: Verify via Prisma Studio**

```bash
npx prisma studio
```

Open the SystemTemplate table and confirm 9 rows.

- [ ] **Step 4: Commit**

```bash
git add prisma/seed-templates.ts
git commit -m "feat: seed system templates for all 9 contract categories"
```

---

## Task 4: WorkflowRule lib + tests

**Files:**
- Create: `lib/workflow/rules.ts`
- Create: `lib/workflow/__tests__/rules.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// lib/workflow/__tests__/rules.test.ts
import { requiresLegalApproval, upsertWorkflowRule } from '../rules'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workflowRule: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  },
}))

beforeEach(() => jest.clearAllMocks())

describe('requiresLegalApproval', () => {
  it('returns false when no rule exists (default: no approval required)', async () => {
    jest.mocked(prisma.workflowRule.findUnique).mockResolvedValue(null)
    const result = await requiresLegalApproval('ws-1', 'NDA')
    expect(result).toBe(false)
  })

  it('returns true when rule requires approval', async () => {
    jest.mocked(prisma.workflowRule.findUnique).mockResolvedValue({
      id: 'wr-1',
      workspaceId: 'ws-1',
      category: 'NDA',
      requiresLegalApproval: true,
    } as never)
    const result = await requiresLegalApproval('ws-1', 'NDA')
    expect(result).toBe(true)
  })

  it('returns false when rule explicitly says false', async () => {
    jest.mocked(prisma.workflowRule.findUnique).mockResolvedValue({
      id: 'wr-1',
      workspaceId: 'ws-1',
      category: 'EMPLOYMENT',
      requiresLegalApproval: false,
    } as never)
    const result = await requiresLegalApproval('ws-1', 'EMPLOYMENT')
    expect(result).toBe(false)
  })

  it('queries by workspaceId and category', async () => {
    jest.mocked(prisma.workflowRule.findUnique).mockResolvedValue(null)
    await requiresLegalApproval('ws-abc', 'LOAN_FINANCING')
    expect(prisma.workflowRule.findUnique).toHaveBeenCalledWith({
      where: { workspaceId_category: { workspaceId: 'ws-abc', category: 'LOAN_FINANCING' } },
    })
  })
})

describe('upsertWorkflowRule', () => {
  it('calls prisma upsert with correct data', async () => {
    jest.mocked(prisma.workflowRule.upsert).mockResolvedValue({} as never)
    await upsertWorkflowRule('ws-1', 'NDA', true)
    expect(prisma.workflowRule.upsert).toHaveBeenCalledWith({
      where: { workspaceId_category: { workspaceId: 'ws-1', category: 'NDA' } },
      create: { workspaceId: 'ws-1', category: 'NDA', requiresLegalApproval: true },
      update: { requiresLegalApproval: true },
    })
  })
})
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
npm test -- --testPathPattern=lib/workflow
```

Expected: `Cannot find module '../rules'`

- [ ] **Step 3: Implement rules.ts**

```typescript
// lib/workflow/rules.ts
import { prisma } from '@/lib/db/client'
import type { ContractCategory } from '@prisma/client'

export async function requiresLegalApproval(
  workspaceId: string,
  category: ContractCategory
): Promise<boolean> {
  const rule = await prisma.workflowRule.findUnique({
    where: { workspaceId_category: { workspaceId, category } },
  })
  return rule?.requiresLegalApproval ?? false
}

export async function upsertWorkflowRule(
  workspaceId: string,
  category: ContractCategory,
  requiresApproval: boolean
): Promise<void> {
  await prisma.workflowRule.upsert({
    where: { workspaceId_category: { workspaceId, category } },
    create: { workspaceId, category, requiresLegalApproval: requiresApproval },
    update: { requiresLegalApproval: requiresApproval },
  })
}

export async function getWorkflowRules(
  workspaceId: string
): Promise<Array<{ category: ContractCategory; requiresLegalApproval: boolean }>> {
  return prisma.workflowRule.findMany({
    where: { workspaceId },
    select: { category: true, requiresLegalApproval: true },
  })
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
npm test -- --testPathPattern=lib/workflow
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/workflow/
git commit -m "feat: WorkflowRule lib — requiresLegalApproval, upsertWorkflowRule"
```

---

## Task 5: AI contract generation lib + tests

**Files:**
- Create: `lib/ai/generate-contract.ts`
- Create: `lib/ai/__tests__/generate-contract.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// lib/ai/__tests__/generate-contract.test.ts
import { generateContractSections } from '../generate-contract'

jest.mock('ai', () => ({ generateObject: jest.fn() }))
jest.mock('@ai-sdk/anthropic', () => ({ anthropic: jest.fn(() => 'mocked-model') }))

const { generateObject } = require('ai')

const baseQuestionnaire = {
  party1Name: 'Acme Ltd',
  party1Role: 'Vendor',
  party1Address: '1 Lagos Island, Lagos',
  party2Name: 'Beta Corp',
  party2Role: 'Client',
  party2Address: '5 Abuja Way, FCT',
  effectiveDate: '2026-07-01',
  termOrEndDate: '2027-06-30',
  contractValueNaira: '2000000',
  governingLaw: 'Nigerian law',
  noticePeriodDays: '30',
  keyObligations: 'Supply of software services',
  specialTerms: '',
}

beforeEach(() => jest.clearAllMocks())

describe('generateContractSections', () => {
  it('returns sections from Claude response', async () => {
    const mockSections = [
      { order: 1, name: 'Parties', content: 'Acme Ltd and Beta Corp.' },
      { order: 2, name: 'Term', content: 'From 2026-07-01 to 2027-06-30.' },
    ]
    jest.mocked(generateObject).mockResolvedValue({ object: { sections: mockSections } })

    const result = await generateContractSections(baseQuestionnaire, 'VENDOR_SUPPLIER')
    expect(result).toEqual(mockSections)
  })

  it('calls generateObject with anthropic model', async () => {
    jest.mocked(generateObject).mockResolvedValue({ object: { sections: [] } })
    await generateContractSections(baseQuestionnaire, 'NDA')
    expect(generateObject).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'mocked-model' })
    )
  })

  it('includes category in prompt', async () => {
    jest.mocked(generateObject).mockResolvedValue({ object: { sections: [] } })
    await generateContractSections(baseQuestionnaire, 'EMPLOYMENT')
    const call = jest.mocked(generateObject).mock.calls[0][0]
    expect(call.prompt).toContain('EMPLOYMENT')
  })
})
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
npm test -- --testPathPattern=lib/ai
```

Expected: `Cannot find module '../generate-contract'`

- [ ] **Step 3: Implement generate-contract.ts**

```typescript
// lib/ai/generate-contract.ts
import { generateObject } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'
import { z } from 'zod'
import type { ContractCategory } from '@prisma/client'

const SectionSchema = z.object({
  order: z.number().int(),
  name: z.string(),
  content: z.string(),
})

const ContractSectionsSchema = z.object({
  sections: z.array(SectionSchema),
})

export type GeneratedSection = z.infer<typeof SectionSchema>

export type AiQuestionnaire = {
  party1Name: string
  party1Role: string
  party1Address: string
  party2Name: string
  party2Role: string
  party2Address: string
  effectiveDate: string
  termOrEndDate: string
  contractValueNaira?: string
  governingLaw: string
  noticePeriodDays: string
  keyObligations: string
  specialTerms: string
  // category-specific optional fields
  jobTitle?: string
  probationPeriod?: string
  salary?: string
  leaveEntitlementDays?: string
  propertyAddress?: string
  rentAmount?: string
  depositAmount?: string
  confidentialityPeriod?: string
  permittedDisclosures?: string
  principalAmount?: string
  interestRate?: string
  repaymentSchedule?: string
}

const SYSTEM_PROMPT = `You are an experienced Nigerian contract lawyer. Generate a professionally formatted contract divided into clearly named sections. Use plain, precise English suitable for Nigerian business contracts. Base your response strictly on the information provided — never invent parties, dates, values, or obligations not in the questionnaire. Include all standard Nigerian-law provisions (governing law, dispute resolution via arbitration under the Arbitration and Conciliation Act, notice requirements). Return 7–12 sections ordered logically.`

export async function generateContractSections(
  questionnaire: AiQuestionnaire,
  category: ContractCategory
): Promise<GeneratedSection[]> {
  const { object } = await generateObject({
    model: anthropic('claude-sonnet-4-6'),
    schema: ContractSectionsSchema,
    system: SYSTEM_PROMPT,
    prompt: `Generate a ${category.replace(/_/g, ' ')} contract with these details:\n${JSON.stringify(questionnaire, null, 2)}`,
  })
  return object.sections
}

export async function improveSection(
  sectionName: string,
  sectionContent: string,
  contractContext: string
): Promise<string> {
  const { object } = await generateObject({
    model: anthropic('claude-sonnet-4-6'),
    schema: z.object({ improvedContent: z.string() }),
    system: SYSTEM_PROMPT,
    prompt: `Improve this "${sectionName}" section of a Nigerian contract. Keep the same meaning but make it clearer, more precise, and legally appropriate.\n\nContract context: ${contractContext}\n\nCurrent content:\n${sectionContent}`,
  })
  return object.improvedContent
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
npm test -- --testPathPattern=lib/ai
```

Expected: 3 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/ai/
git commit -m "feat: AI contract generation lib using Vercel AI SDK + Claude structured output"
```

---

## Task 6: ContractSection CRUD lib + tests

**Files:**
- Create: `lib/contracts/sections.ts`
- Create: `lib/contracts/__tests__/sections.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// lib/contracts/__tests__/sections.test.ts
import { getSections, saveSections } from '../sections'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    contractSection: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}))

beforeEach(() => jest.clearAllMocks())

const mockSections = [
  { id: 's-1', contractId: 'ct-1', order: 1, name: 'Parties', content: 'A and B', updatedAt: new Date() },
  { id: 's-2', contractId: 'ct-1', order: 2, name: 'Term', content: '1 year', updatedAt: new Date() },
]

describe('getSections', () => {
  it('returns sections ordered by order field', async () => {
    jest.mocked(prisma.contractSection.findMany).mockResolvedValue(mockSections as never)
    const result = await getSections('ct-1')
    expect(result).toEqual(mockSections)
    expect(prisma.contractSection.findMany).toHaveBeenCalledWith({
      where: { contractId: 'ct-1' },
      orderBy: { order: 'asc' },
    })
  })

  it('returns empty array when no sections', async () => {
    jest.mocked(prisma.contractSection.findMany).mockResolvedValue([])
    const result = await getSections('ct-1')
    expect(result).toEqual([])
  })
})

describe('saveSections', () => {
  it('deletes existing then creates new sections in a transaction', async () => {
    jest.mocked(prisma.$transaction).mockImplementation(async (ops) => {
      for (const op of ops) await op
    })
    jest.mocked(prisma.contractSection.deleteMany).mockResolvedValue({ count: 2 } as never)
    jest.mocked(prisma.contractSection.createMany).mockResolvedValue({ count: 2 } as never)

    const newSections = [
      { order: 1, name: 'Parties', content: 'A and B' },
      { order: 2, name: 'Term', content: '2 years' },
    ]
    await saveSections('ct-1', newSections)

    expect(prisma.$transaction).toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
npm test -- --testPathPattern=lib/contracts/__tests__/sections
```

Expected: `Cannot find module '../sections'`

- [ ] **Step 3: Implement sections.ts**

```typescript
// lib/contracts/sections.ts
import { prisma } from '@/lib/db/client'
import type { ContractSection } from '@prisma/client'

export type SectionInput = { order: number; name: string; content: string }

export async function getSections(contractId: string): Promise<ContractSection[]> {
  return prisma.contractSection.findMany({
    where: { contractId },
    orderBy: { order: 'asc' },
  })
}

export async function saveSections(contractId: string, sections: SectionInput[]): Promise<void> {
  await prisma.$transaction([
    prisma.contractSection.deleteMany({ where: { contractId } }),
    prisma.contractSection.createMany({
      data: sections.map((s) => ({ ...s, contractId })),
    }),
  ])
}

export async function getSectionsFromTemplate(
  category: import('@prisma/client').ContractCategory
): Promise<SectionInput[]> {
  const template = await prisma.systemTemplate.findUnique({ where: { category } })
  if (!template) return []
  return template.sections as SectionInput[]
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
npm test -- --testPathPattern=lib/contracts/__tests__/sections
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/contracts/sections.ts lib/contracts/__tests__/sections.test.ts
git commit -m "feat: ContractSection CRUD lib — getSections, saveSections, getSectionsFromTemplate"
```

---

## Task 7: Legal approval lib + tests

**Files:**
- Create: `lib/legal/approval.ts`
- Create: `lib/legal/__tests__/approval.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// lib/legal/__tests__/approval.test.ts
import { submitForLegalReview, approveLegalReview, requestOverride, reviewOverride } from '../approval'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    contract: { update: jest.fn(), findUnique: jest.fn() },
    legalOverrideRequest: { create: jest.fn(), update: jest.fn() },
  },
}))

beforeEach(() => jest.clearAllMocks())

describe('submitForLegalReview', () => {
  it('sets legalApprovalStatus to PENDING and assigns approver', async () => {
    jest.mocked(prisma.contract.update).mockResolvedValue({} as never)
    await submitForLegalReview('ct-1', 'member-1')
    expect(prisma.contract.update).toHaveBeenCalledWith({
      where: { id: 'ct-1' },
      data: { legalApprovalStatus: 'PENDING', legalApproverId: 'member-1' },
    })
  })
})

describe('approveLegalReview', () => {
  it('sets legalApprovalStatus to APPROVED and records timestamp', async () => {
    jest.mocked(prisma.contract.update).mockResolvedValue({} as never)
    await approveLegalReview('ct-1')
    expect(prisma.contract.update).toHaveBeenCalledWith({
      where: { id: 'ct-1' },
      data: {
        legalApprovalStatus: 'APPROVED',
        legalApprovedAt: expect.any(Date),
      },
    })
  })
})

describe('requestOverride', () => {
  it('creates a LegalOverrideRequest record', async () => {
    jest.mocked(prisma.legalOverrideRequest.create).mockResolvedValue({ id: 'lor-1' } as never)
    await requestOverride('ct-1', 'member-1', 'Simple NDA, no legal risk.')
    expect(prisma.legalOverrideRequest.create).toHaveBeenCalledWith({
      data: {
        contractId: 'ct-1',
        requestedById: 'member-1',
        reason: 'Simple NDA, no legal risk.',
        status: 'PENDING',
      },
    })
  })
})

describe('reviewOverride', () => {
  it('approves override and sets contract to APPROVED', async () => {
    jest.mocked(prisma.legalOverrideRequest.update).mockResolvedValue({} as never)
    jest.mocked(prisma.contract.update).mockResolvedValue({} as never)
    await reviewOverride('lor-1', 'ct-1', 'reviewer-1', true)
    expect(prisma.legalOverrideRequest.update).toHaveBeenCalledWith({
      where: { id: 'lor-1' },
      data: { status: 'APPROVED', reviewedById: 'reviewer-1', reviewedAt: expect.any(Date) },
    })
    expect(prisma.contract.update).toHaveBeenCalledWith({
      where: { id: 'ct-1' },
      data: { legalApprovalStatus: 'APPROVED', legalApprovedAt: expect.any(Date) },
    })
  })

  it('denies override without changing contract status', async () => {
    jest.mocked(prisma.legalOverrideRequest.update).mockResolvedValue({} as never)
    await reviewOverride('lor-1', 'ct-1', 'reviewer-1', false)
    expect(prisma.legalOverrideRequest.update).toHaveBeenCalledWith({
      where: { id: 'lor-1' },
      data: { status: 'DENIED', reviewedById: 'reviewer-1', reviewedAt: expect.any(Date) },
    })
    expect(prisma.contract.update).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
npm test -- --testPathPattern=lib/legal
```

Expected: `Cannot find module '../approval'`

- [ ] **Step 3: Implement approval.ts**

```typescript
// lib/legal/approval.ts
import { prisma } from '@/lib/db/client'

export async function submitForLegalReview(
  contractId: string,
  approverId: string
): Promise<void> {
  await prisma.contract.update({
    where: { id: contractId },
    data: { legalApprovalStatus: 'PENDING', legalApproverId: approverId },
  })
}

export async function approveLegalReview(contractId: string): Promise<void> {
  await prisma.contract.update({
    where: { id: contractId },
    data: { legalApprovalStatus: 'APPROVED', legalApprovedAt: new Date() },
  })
}

export async function autoApprove(contractId: string): Promise<void> {
  await prisma.contract.update({
    where: { id: contractId },
    data: { legalApprovalStatus: 'APPROVED', legalApprovedAt: new Date() },
  })
}

export async function requestOverride(
  contractId: string,
  requestedById: string,
  reason: string
): Promise<void> {
  await prisma.legalOverrideRequest.create({
    data: { contractId, requestedById, reason, status: 'PENDING' },
  })
}

export async function reviewOverride(
  overrideId: string,
  contractId: string,
  reviewedById: string,
  approved: boolean
): Promise<void> {
  await prisma.legalOverrideRequest.update({
    where: { id: overrideId },
    data: {
      status: approved ? 'APPROVED' : 'DENIED',
      reviewedById,
      reviewedAt: new Date(),
    },
  })
  if (approved) {
    await prisma.contract.update({
      where: { id: contractId },
      data: { legalApprovalStatus: 'APPROVED', legalApprovedAt: new Date() },
    })
  }
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
npm test -- --testPathPattern=lib/legal
```

Expected: 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/legal/
git commit -m "feat: legal approval lib — submit, approve, requestOverride, reviewOverride"
```

---

## Task 8: Legal workflow email notifications

**Files:**
- Create: `lib/email/legal-notifications.ts`
- Create: `lib/email/__tests__/legal-notifications.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// lib/email/__tests__/legal-notifications.test.ts
import {
  sendLegalReviewRequestEmail,
  sendLegalApprovedEmail,
  sendOverrideRequestEmail,
  sendOverrideDecisionEmail,
} from '../legal-notifications'

const mockSend = jest.fn().mockResolvedValue({ data: {}, error: null })
jest.mock('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({ emails: { send: mockSend } })),
}))

process.env.RESEND_API_KEY = 'test-key'
process.env.NEXT_PUBLIC_APP_URL = 'https://app.contractly.test'

beforeEach(() => mockSend.mockClear())

describe('sendLegalReviewRequestEmail', () => {
  it('sends email to approver with contract title and link', async () => {
    await sendLegalReviewRequestEmail({
      to: 'approver@test.com',
      contractTitle: 'NDA — Acme',
      reviewUrl: 'https://app.contractly.test/lawyer',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'approver@test.com',
        subject: expect.stringContaining('NDA — Acme'),
        html: expect.stringContaining('https://app.contractly.test/lawyer'),
      })
    )
  })
})

describe('sendLegalApprovedEmail', () => {
  it('sends approval confirmation to drafter', async () => {
    await sendLegalApprovedEmail({
      to: 'drafter@test.com',
      contractTitle: 'Vendor Agreement',
      contractUrl: 'https://app.contractly.test/contracts/ct-1',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'drafter@test.com',
        html: expect.stringContaining('Vendor Agreement'),
      })
    )
  })
})

describe('sendOverrideRequestEmail', () => {
  it('sends override request to admin', async () => {
    await sendOverrideRequestEmail({
      to: 'admin@test.com',
      contractTitle: 'NDA',
      reason: 'Low risk contract',
      reviewUrl: 'https://app.contractly.test/lawyer',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'admin@test.com' })
    )
  })
})

describe('sendOverrideDecisionEmail', () => {
  it('sends approval decision to requester', async () => {
    await sendOverrideDecisionEmail({
      to: 'user@test.com',
      contractTitle: 'NDA',
      approved: true,
      contractUrl: 'https://app.contractly.test/contracts/ct-1',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'user@test.com' })
    )
  })
})
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
npm test -- --testPathPattern=lib/email/__tests__/legal
```

Expected: `Cannot find module '../legal-notifications'`

- [ ] **Step 3: Implement legal-notifications.ts**

```typescript
// lib/email/legal-notifications.ts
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
  if (error) throw new Error(`Resend error: ${error.message}`)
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
  if (error) throw new Error(`Resend error: ${error.message}`)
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
  if (error) throw new Error(`Resend error: ${error.message}`)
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
  if (error) throw new Error(`Resend error: ${error.message}`)
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
npm test -- --testPathPattern=lib/email/__tests__/legal
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/email/legal-notifications.ts lib/email/__tests__/legal-notifications.test.ts
git commit -m "feat: legal workflow email notifications — review request, approval, override"
```

---

## Task 9: Server Actions for the drafting workflow

**Files:**
- Create: `lib/contracts/drafting-actions.ts`
- Create: `lib/contracts/__tests__/drafting-actions.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// lib/contracts/__tests__/drafting-actions.test.ts
import {
  createContractFromTemplate,
  createContractAiDraft,
  saveDraftSections,
  submitContractForReview,
} from '../drafting-actions'
import { prisma } from '@/lib/db/client'
import { createSupabaseServerClient } from '@/lib/auth/session'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    workspace: { create: jest.fn() },
    counterparty: { create: jest.fn() },
    contract: { create: jest.fn(), update: jest.fn(), findUnique: jest.fn() },
    contractSection: { deleteMany: jest.fn(), createMany: jest.fn() },
    $transaction: jest.fn(),
  },
}))
jest.mock('@/lib/auth/session')
jest.mock('next/navigation', () => ({ redirect: jest.fn((url: string) => { throw new Error(`REDIRECT:${url}`) }) }))
jest.mock('@/lib/contracts/sections', () => ({
  getSectionsFromTemplate: jest.fn().mockResolvedValue([
    { order: 1, name: 'Parties', content: 'placeholder' },
  ]),
  saveSections: jest.fn(),
}))
jest.mock('@/lib/ai/generate-contract', () => ({
  generateContractSections: jest.fn().mockResolvedValue([
    { order: 1, name: 'Parties', content: 'ai generated' },
  ]),
}))
jest.mock('@/lib/workflow/rules', () => ({
  requiresLegalApproval: jest.fn().mockResolvedValue(false),
}))

const mockMember = { id: 'member-1', workspaceId: 'ws-1', userId: 'user-1', role: 'admin', canApproveLegal: false }
const mockContract = { id: 'ct-1', title: 'Test', workspaceId: 'ws-1', legalApprovalStatus: 'NOT_REQUIRED' }

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createSupabaseServerClient).mockResolvedValue({
    auth: { getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-1', email: 'test@test.com' } } }) },
  } as never)
  jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember as never)
  jest.mocked(prisma.counterparty.create).mockResolvedValue({ id: 'cp-1' } as never)
  jest.mocked(prisma.contract.create).mockResolvedValue(mockContract as never)
  jest.mocked(prisma.$transaction).mockImplementation(async (ops) => {
    for (const op of ops) await op
  })
})

describe('createContractFromTemplate', () => {
  it('creates contract and redirects to section editor', async () => {
    const formData = new FormData()
    formData.set('title', 'NDA Test')
    formData.set('category', 'NDA')
    formData.set('counterparty_name', 'Acme')
    formData.set('counterparty_role', 'CLIENT')
    formData.set('effective_date', '2026-07-01')
    formData.set('renewal_type', 'ONE_TIME')

    await expect(createContractFromTemplate(null, formData)).rejects.toThrow('REDIRECT:/contracts/ct-1/edit')
  })
})

describe('saveDraftSections', () => {
  it('calls saveSections with parsed section data', async () => {
    const { saveSections } = await import('@/lib/contracts/sections')
    const formData = new FormData()
    formData.set('sections', JSON.stringify([{ order: 1, name: 'Parties', content: 'A and B' }]))

    await saveDraftSections('ct-1', formData)
    expect(saveSections).toHaveBeenCalledWith('ct-1', [{ order: 1, name: 'Parties', content: 'A and B' }])
  })
})
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
npm test -- --testPathPattern=lib/contracts/__tests__/drafting-actions
```

Expected: `Cannot find module '../drafting-actions'`

- [ ] **Step 3: Implement drafting-actions.ts**

```typescript
// lib/contracts/drafting-actions.ts
'use server'

import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getSectionsFromTemplate, saveSections } from '@/lib/contracts/sections'
import { generateContractSections, improveSection } from '@/lib/ai/generate-contract'
import { requiresLegalApproval } from '@/lib/workflow/rules'
import { submitForLegalReview, autoApprove } from '@/lib/legal/approval'
import { requestOverride as requestOverrideFn } from '@/lib/legal/approval'
import type { ContractCategory, RenewalType, CounterpartyRole } from '@prisma/client'
import type { AiQuestionnaire } from '@/lib/ai/generate-contract'
import type { SectionInput } from '@/lib/contracts/sections'

type ActionState = { error: string } | null

async function getAuthMember() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { user: null, member: null }
  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  return { user, member }
}

type ContractMeta = {
  title: string
  category: ContractCategory
  counterpartyName: string
  counterpartyRole: CounterpartyRole
  counterpartyContact?: string
  effectiveDate: string
  endDate?: string
  termLengthMonths?: number
  renewalType: RenewalType
  noticePeriodDays?: number
  contractValueKobo?: number
}

function parseMetaFromForm(formData: FormData): ContractMeta | null {
  const title = formData.get('title') as string
  const category = formData.get('category') as ContractCategory
  const counterpartyName = formData.get('counterparty_name') as string
  const counterpartyRole = formData.get('counterparty_role') as CounterpartyRole
  const effectiveDate = formData.get('effective_date') as string
  const renewalType = formData.get('renewal_type') as RenewalType
  if (!title || !category || !counterpartyName || !counterpartyRole || !effectiveDate || !renewalType) return null

  const endDateStr = formData.get('end_date') as string
  const termStr = formData.get('term_length_months') as string
  const noticeStr = formData.get('notice_period_days') as string
  const valueStr = formData.get('contract_value') as string
  const contact = formData.get('counterparty_contact') as string

  return {
    title, category, counterpartyName, counterpartyRole,
    counterpartyContact: contact || undefined,
    effectiveDate,
    endDate: endDateStr || undefined,
    termLengthMonths: termStr ? parseInt(termStr, 10) : undefined,
    renewalType,
    noticePeriodDays: noticeStr ? parseInt(noticeStr, 10) : 30,
    contractValueKobo: valueStr ? Math.round(parseFloat(valueStr) * 100) : undefined,
  }
}

async function createContractRecord(
  member: { id: string; workspaceId: string },
  meta: ContractMeta,
  startingPoint: 'SYSTEM_TEMPLATE' | 'USER_TEMPLATE' | 'AI_GENERATED',
  userId: string
) {
  const counterparty = await prisma.counterparty.create({
    data: {
      workspaceId: member.workspaceId,
      name: meta.counterpartyName,
      role: meta.counterpartyRole,
      contactInfo: meta.counterpartyContact ?? null,
    },
  })

  const contract = await prisma.contract.create({
    data: {
      workspaceId: member.workspaceId,
      title: meta.title,
      category: meta.category,
      counterpartyId: counterparty.id,
      renewalType: meta.renewalType,
      effectiveDate: new Date(meta.effectiveDate),
      endDate: meta.endDate ? new Date(meta.endDate) : null,
      termLengthMonths: meta.termLengthMonths ?? null,
      noticePeriodDays: meta.noticePeriodDays ?? 30,
      contractValueKobo: meta.contractValueKobo ?? null,
      ownerId: member.id,
      startingPoint,
      statusEvents: { create: { toStatus: 'DRAFT', triggeredBy: 'user', triggeredByUserId: userId } },
    },
  })
  return contract
}

export async function createContractFromTemplate(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  const meta = parseMetaFromForm(formData)
  if (!meta) return { error: 'Please fill in all required fields.' }

  let contractId: string
  try {
    const contract = await createContractRecord(member, meta, 'SYSTEM_TEMPLATE', user.id)
    const templateSections = await getSectionsFromTemplate(meta.category)
    await saveSections(contract.id, templateSections)

    const needsApproval = await requiresLegalApproval(member.workspaceId, meta.category)
    if (!needsApproval) await autoApprove(contract.id)
    else await prisma.contract.update({ where: { id: contract.id }, data: { legalApprovalStatus: 'NOT_REQUIRED' } })

    contractId = contract.id
  } catch (e) {
    console.error('[createContractFromTemplate]', e)
    return { error: 'Failed to create contract. Please try again.' }
  }

  redirect(`/contracts/${contractId}/edit`)
}

export async function createContractUserUpload(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  const meta = parseMetaFromForm(formData)
  if (!meta) return { error: 'Please fill in all required fields.' }

  let contractId: string
  try {
    const contract = await createContractRecord(member, meta, 'USER_TEMPLATE', user.id)
    contractId = contract.id
  } catch (e) {
    console.error('[createContractUserUpload]', e)
    return { error: 'Failed to create contract. Please try again.' }
  }

  redirect(`/contracts/${contractId}/edit`)
}

export async function createContractAiDraft(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  const meta = parseMetaFromForm(formData)
  if (!meta) return { error: 'Please fill in all required fields.' }

  let contractId: string
  try {
    const contract = await createContractRecord(member, meta, 'AI_GENERATED', user.id)
    contractId = contract.id
  } catch (e) {
    console.error('[createContractAiDraft]', e)
    return { error: 'Failed to create contract. Please try again.' }
  }

  redirect(`/contracts/${contractId}/questionnaire`)
}

export async function generateAiSections(
  contractId: string,
  questionnaire: AiQuestionnaire
): Promise<{ error: string } | { sections: SectionInput[] }> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  const contract = await prisma.contract.findUnique({ where: { id: contractId } })
  if (!contract || contract.workspaceId !== member.workspaceId) return { error: 'Contract not found.' }

  try {
    const sections = await generateContractSections(questionnaire, contract.category)
    await saveSections(contractId, sections)
    return { sections }
  } catch (e) {
    console.error('[generateAiSections]', e)
    return { error: 'AI generation failed. Please try again.' }
  }
}

export async function saveDraftSections(contractId: string, formData: FormData): Promise<void> {
  const raw = formData.get('sections') as string
  const sections: SectionInput[] = JSON.parse(raw)
  await saveSections(contractId, sections)
}

export async function improveSectionAction(
  contractId: string,
  sectionName: string,
  sectionContent: string,
  contractContext: string
): Promise<{ error: string } | { content: string }> {
  try {
    const improved = await improveSection(sectionName, sectionContent, contractContext)
    return { content: improved }
  } catch (e) {
    console.error('[improveSectionAction]', e)
    return { error: 'AI improve failed. Please try again.' }
  }
}

export async function submitContractForReview(
  contractId: string,
  approverId: string
): Promise<ActionState> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  try {
    await submitForLegalReview(contractId, approverId)
  } catch (e) {
    console.error('[submitContractForReview]', e)
    return { error: 'Failed to submit for review.' }
  }
  return null
}

export async function requestOverrideAction(
  contractId: string,
  reason: string
): Promise<ActionState> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  try {
    await requestOverrideFn(contractId, member.id, reason)
  } catch (e) {
    console.error('[requestOverrideAction]', e)
    return { error: 'Failed to submit override request.' }
  }
  return null
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
npm test -- --testPathPattern=lib/contracts/__tests__/drafting-actions
```

Expected: 2 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/contracts/drafting-actions.ts lib/contracts/__tests__/drafting-actions.test.ts
git commit -m "feat: Server Actions for drafting workflow — template, upload, AI generate, submit for review"
```

---

## Task 10: Modify /contracts/new — starting point picker

**Files:**
- Modify: `app/(dashboard)/contracts/new/page.tsx`
- Create: `app/(dashboard)/contracts/[id]/questionnaire/page.tsx`

- [ ] **Step 1: Replace /contracts/new/page.tsx with multi-step version**

The existing page uses `createContract` from `lib/contracts/actions`. Replace the entire file:

```tsx
// app/(dashboard)/contracts/new/page.tsx
'use client'

import { useState, useActionState } from 'react'
import Link from 'next/link'
import { createContractFromTemplate, createContractUserUpload, createContractAiDraft } from '@/lib/contracts/drafting-actions'

type StartingPoint = 'SYSTEM_TEMPLATE' | 'USER_TEMPLATE' | 'AI_GENERATED' | null

const CATEGORIES = [
  { value: 'VENDOR_SUPPLIER', label: 'Vendor / Supplier' },
  { value: 'CLIENT_CUSTOMER', label: 'Client / Customer' },
  { value: 'DISTRIBUTION_RESELLER', label: 'Distribution / Reseller' },
  { value: 'LOAN_FINANCING', label: 'Loan / Financing' },
  { value: 'EMPLOYMENT', label: 'Employment' },
  { value: 'CONTRACTOR_FREELANCER', label: 'Contractor / Freelancer' },
  { value: 'NDA', label: 'NDA' },
  { value: 'TERMINATION_SETTLEMENT', label: 'Termination / Settlement' },
  { value: 'LEASE_TENANCY', label: 'Lease / Tenancy' },
  { value: 'PARTNERSHIP_JV', label: 'Partnership / JV' },
  { value: 'SHAREHOLDER_GOVERNANCE', label: 'Shareholder / Governance' },
  { value: 'OTHER', label: 'Other' },
]

const RENEWAL_TYPES = [
  { value: 'MANUAL', label: 'Manual Renewal Required' },
  { value: 'AUTO_EVERGREEN', label: 'Auto-Renews Unless Cancelled' },
  { value: 'FIXED_TERM', label: 'Fixed Term (No Renewal)' },
  { value: 'ONE_TIME', label: 'One-Time / Project-Based' },
]

const COUNTERPARTY_ROLES = [
  { value: 'CLIENT', label: 'Client' },
  { value: 'VENDOR', label: 'Vendor' },
  { value: 'EMPLOYEE', label: 'Employee' },
  { value: 'CONTRACTOR', label: 'Contractor' },
  { value: 'LANDLORD', label: 'Landlord' },
  { value: 'PARTNER', label: 'Partner' },
  { value: 'OTHER', label: 'Other' },
]

const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'
const labelCls = 'block text-sm font-medium text-gray-700 mb-1'
const selectCls = inputCls + ' bg-white'

const STARTING_POINTS = [
  {
    value: 'SYSTEM_TEMPLATE' as const,
    title: 'Use System Template',
    description: 'Start from a pre-built Nigerian-law template for your contract category.',
    icon: '📄',
  },
  {
    value: 'USER_TEMPLATE' as const,
    title: 'Upload Your Own',
    description: 'Upload a PDF or Word doc as reference. You\'ll fill in sections manually.',
    icon: '⬆️',
  },
  {
    value: 'AI_GENERATED' as const,
    title: 'AI Generate',
    description: 'Answer a short questionnaire and Claude will draft the contract sections.',
    icon: '✨',
  },
]

function MetadataForm({
  startingPoint,
  action,
  onBack,
}: {
  startingPoint: StartingPoint
  action: (formData: FormData) => void
  onBack: () => void
}) {
  const [state, formAction, pending] = useActionState(
    startingPoint === 'SYSTEM_TEMPLATE'
      ? createContractFromTemplate
      : startingPoint === 'USER_TEMPLATE'
      ? createContractUserUpload
      : createContractAiDraft,
    null
  )

  return (
    <form action={formAction} encType="multipart/form-data" className="space-y-8">
      {state?.error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {state.error}
        </p>
      )}

      <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Contract Details</h2>

        <div>
          <label htmlFor="title" className={labelCls}>Title <span className="text-red-500">*</span></label>
          <input id="title" name="title" type="text" required className={inputCls} />
        </div>

        <div>
          <label htmlFor="category" className={labelCls}>Category <span className="text-red-500">*</span></label>
          <select id="category" name="category" required className={selectCls}>
            <option value="">Select a category</option>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="effective_date" className={labelCls}>Effective Date <span className="text-red-500">*</span></label>
            <input id="effective_date" name="effective_date" type="date" required className={inputCls} />
          </div>
          <div>
            <label htmlFor="end_date" className={labelCls}>End Date</label>
            <input id="end_date" name="end_date" type="date" className={inputCls} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="term_length_months" className={labelCls}>Term Length (months)</label>
            <input id="term_length_months" name="term_length_months" type="number" min="1" className={inputCls} placeholder="e.g. 12" />
            <p className="mt-1 text-xs text-gray-400">Use if no fixed end date</p>
          </div>
          <div>
            <label htmlFor="notice_period_days" className={labelCls}>Notice Period (days)</label>
            <input id="notice_period_days" name="notice_period_days" type="number" min="0" defaultValue="30" className={inputCls} />
          </div>
        </div>

        <div>
          <label htmlFor="renewal_type" className={labelCls}>Renewal Type <span className="text-red-500">*</span></label>
          <select id="renewal_type" name="renewal_type" required className={selectCls}>
            <option value="">Select renewal type</option>
            {RENEWAL_TYPES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="contract_value" className={labelCls}>Contract Value (₦)</label>
          <input id="contract_value" name="contract_value" type="number" min="0" step="0.01" className={inputCls} placeholder="e.g. 500000" />
        </div>
      </section>

      <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Counterparty</h2>
        <div>
          <label htmlFor="counterparty_name" className={labelCls}>Name <span className="text-red-500">*</span></label>
          <input id="counterparty_name" name="counterparty_name" type="text" required className={inputCls} />
        </div>
        <div>
          <label htmlFor="counterparty_role" className={labelCls}>Role <span className="text-red-500">*</span></label>
          <select id="counterparty_role" name="counterparty_role" required className={selectCls}>
            <option value="">Select a role</option>
            {COUNTERPARTY_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="counterparty_contact" className={labelCls}>Contact Info</label>
          <input id="counterparty_contact" name="counterparty_contact" type="text" className={inputCls} placeholder="Email, phone, or address" />
        </div>
      </section>

      {startingPoint === 'USER_TEMPLATE' && (
        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Reference Document (Optional)</h2>
          <div>
            <label htmlFor="contract_file" className={labelCls}>Upload contract document</label>
            <input id="contract_file" name="contract_file" type="file" accept=".pdf,.doc,.docx"
              className="w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
            <p className="mt-1 text-xs text-gray-400">PDF, DOC, or DOCX — max 10 MB</p>
          </div>
        </section>
      )}

      <div className="flex gap-3">
        <button type="button" onClick={onBack} className="text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg px-4 py-2">
          ← Back
        </button>
        <button type="submit" disabled={pending}
          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium rounded-lg px-6 py-2 text-sm">
          {pending ? 'Creating…' : startingPoint === 'AI_GENERATED' ? 'Continue to Questionnaire →' : 'Create & Open Editor'}
        </button>
      </div>
    </form>
  )
}

export default function NewContractPage() {
  const [startingPoint, setStartingPoint] = useState<StartingPoint>(null)

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">New Contract</h1>
        {!startingPoint && (
          <Link href="/contracts" className="text-sm text-gray-500 hover:text-gray-700">← Back</Link>
        )}
      </div>

      {!startingPoint ? (
        <div className="space-y-4">
          <p className="text-sm text-gray-600 mb-6">How would you like to start this contract?</p>
          {STARTING_POINTS.map((sp) => (
            <button key={sp.value} onClick={() => setStartingPoint(sp.value)}
              className="w-full text-left bg-white border border-gray-200 hover:border-blue-400 rounded-xl p-5 transition-colors">
              <div className="flex items-start gap-4">
                <span className="text-2xl">{sp.icon}</span>
                <div>
                  <p className="font-medium text-gray-900">{sp.title}</p>
                  <p className="text-sm text-gray-500 mt-1">{sp.description}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div>
          <p className="text-sm text-gray-500 mb-6">
            {STARTING_POINTS.find(s => s.value === startingPoint)?.title} — fill in the contract details below.
          </p>
          <MetadataForm
            startingPoint={startingPoint}
            action={() => {}}
            onBack={() => setStartingPoint(null)}
          />
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Create the AI questionnaire page**

```tsx
// app/(dashboard)/contracts/[id]/questionnaire/page.tsx
'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { generateAiSections } from '@/lib/contracts/drafting-actions'
import type { AiQuestionnaire } from '@/lib/ai/generate-contract'

const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'
const labelCls = 'block text-sm font-medium text-gray-700 mb-1'

export default function QuestionnairePage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [contractId, setContractId] = useState<string>('')

  // Resolve params
  useState(() => {
    params.then(p => setContractId(p.id))
  })

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const fd = new FormData(e.currentTarget)

    const q: AiQuestionnaire = {
      party1Name: fd.get('party1Name') as string,
      party1Role: fd.get('party1Role') as string,
      party1Address: fd.get('party1Address') as string,
      party2Name: fd.get('party2Name') as string,
      party2Role: fd.get('party2Role') as string,
      party2Address: fd.get('party2Address') as string,
      effectiveDate: fd.get('effectiveDate') as string,
      termOrEndDate: fd.get('termOrEndDate') as string,
      contractValueNaira: (fd.get('contractValueNaira') as string) || undefined,
      governingLaw: (fd.get('governingLaw') as string) || 'Nigerian law',
      noticePeriodDays: fd.get('noticePeriodDays') as string,
      keyObligations: fd.get('keyObligations') as string,
      specialTerms: (fd.get('specialTerms') as string) || '',
    }

    startTransition(async () => {
      const result = await generateAiSections(contractId, q)
      if ('error' in result) {
        setError(result.error)
      } else {
        router.push(`/contracts/${contractId}/edit`)
      }
    })
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-2">AI Contract Questionnaire</h1>
      <p className="text-sm text-gray-500 mb-6">
        Fill in the details below. Claude will generate your contract sections based on your answers.
      </p>

      {isPending && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-6 text-center">
          <div className="animate-pulse text-blue-600 font-medium">Generating contract sections…</div>
          <p className="text-sm text-blue-500 mt-1">This usually takes 15–20 seconds.</p>
        </div>
      )}

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-4">{error}</p>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Your Organisation</h2>
          <div><label className={labelCls}>Name *</label><input name="party1Name" required className={inputCls} /></div>
          <div><label className={labelCls}>Role *</label><input name="party1Role" required className={inputCls} placeholder="e.g. Vendor, Employer, Lender" /></div>
          <div><label className={labelCls}>Address *</label><input name="party1Address" required className={inputCls} /></div>
        </section>

        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Counterparty</h2>
          <div><label className={labelCls}>Name *</label><input name="party2Name" required className={inputCls} /></div>
          <div><label className={labelCls}>Role *</label><input name="party2Role" required className={inputCls} /></div>
          <div><label className={labelCls}>Address *</label><input name="party2Address" required className={inputCls} /></div>
        </section>

        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Terms</h2>
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>Effective Date *</label><input name="effectiveDate" type="date" required className={inputCls} /></div>
            <div><label className={labelCls}>End Date / Duration *</label><input name="termOrEndDate" required className={inputCls} placeholder="e.g. 2027-06-30 or 12 months" /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className={labelCls}>Contract Value (₦)</label><input name="contractValueNaira" type="number" min="0" className={inputCls} /></div>
            <div><label className={labelCls}>Notice Period (days)</label><input name="noticePeriodDays" type="number" defaultValue="30" className={inputCls} /></div>
          </div>
          <div><label className={labelCls}>Governing Law</label><input name="governingLaw" defaultValue="Nigerian law" className={inputCls} /></div>
        </section>

        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Obligations & Terms</h2>
          <div>
            <label className={labelCls}>Key Obligations *</label>
            <textarea name="keyObligations" required rows={4} className={inputCls} placeholder="Describe the main obligations of each party…" />
          </div>
          <div>
            <label className={labelCls}>Special Terms</label>
            <textarea name="specialTerms" rows={3} className={inputCls} placeholder="Any special clauses or additional terms…" />
          </div>
        </section>

        <div className="flex gap-3">
          <button type="submit" disabled={isPending}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium rounded-lg px-6 py-2 text-sm">
            {isPending ? 'Generating…' : 'Generate Contract Sections'}
          </button>
        </div>
      </form>
    </div>
  )
}
```

- [ ] **Step 3: Start dev server and verify the page loads**

```bash
npm run dev
```

Visit `http://localhost:3000/contracts/new`. Confirm three starting point cards render.
Click "Use System Template" — confirm the metadata form appears with a "Back" button.

- [ ] **Step 4: Commit**

```bash
git add app/\(dashboard\)/contracts/new/page.tsx app/\(dashboard\)/contracts/
git commit -m "feat: /contracts/new starting-point picker + AI questionnaire page"
```

---

## Task 11: Section editor — /contracts/[id]/edit

**Files:**
- Create: `app/(dashboard)/contracts/[id]/edit/page.tsx`

- [ ] **Step 1: Create the section editor page**

```tsx
// app/(dashboard)/contracts/[id]/edit/page.tsx
'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { saveDraftSections, improveSectionAction } from '@/lib/contracts/drafting-actions'
import type { ContractSection } from '@prisma/client'

// This page is a Client Component that receives sections as props from a Server Component wrapper below.
// We split into two components so sections are fetched server-side.

import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getSections } from '@/lib/contracts/sections'

export default async function SectionEditorPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) notFound()

  const contract = await prisma.contract.findUnique({
    where: { id, workspaceId: member.workspaceId },
    select: { id: true, title: true, category: true, legalApprovalStatus: true },
  })
  if (!contract) notFound()

  const sections = await getSections(id)

  return <SectionEditorClient contractId={id} contractTitle={contract.title} initialSections={sections} />
}

type SectionState = { id?: string; order: number; name: string; content: string }

function SectionEditorClient({
  contractId,
  contractTitle,
  initialSections,
}: {
  contractId: string
  contractTitle: string
  initialSections: ContractSection[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [sections, setSections] = useState<SectionState[]>(
    initialSections.length > 0
      ? initialSections.map(s => ({ id: s.id, order: s.order, name: s.name, content: s.content }))
      : [{ order: 1, name: 'Parties', content: '' }]
  )
  const [improvingIdx, setImprovingIdx] = useState<number | null>(null)
  const [saved, setSaved] = useState(false)

  function updateSection(idx: number, field: 'name' | 'content', value: string) {
    setSections(prev => prev.map((s, i) => i === idx ? { ...s, [field]: value } : s))
    setSaved(false)
  }

  function addSection() {
    setSections(prev => [...prev, { order: prev.length + 1, name: 'New Section', content: '' }])
  }

  function removeSection(idx: number) {
    setSections(prev => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i + 1 })))
  }

  async function handleSave() {
    const formData = new FormData()
    formData.set('sections', JSON.stringify(sections.map(s => ({ order: s.order, name: s.name, content: s.content }))))
    await saveDraftSections(contractId, formData)
    setSaved(true)
  }

  async function handleImprove(idx: number) {
    setImprovingIdx(idx)
    const s = sections[idx]
    const context = `Contract: ${contractTitle}. Other sections: ${sections.filter((_, i) => i !== idx).map(s => s.name).join(', ')}`
    const result = await improveSectionAction(contractId, s.name, s.content, context)
    setImprovingIdx(null)
    if ('content' in result) {
      setSections(prev => prev.map((sec, i) => i === idx ? { ...sec, content: result.content } : sec))
      setSaved(false)
    }
  }

  const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{contractTitle}</h1>
          <p className="text-sm text-gray-500 mt-1">Edit contract sections</p>
        </div>
        <div className="flex gap-3">
          <button onClick={handleSave} disabled={isPending || saved}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium rounded-lg px-4 py-2 text-sm">
            {saved ? 'Saved ✓' : 'Save Draft'}
          </button>
          <button onClick={() => router.push(`/contracts/${contractId}`)}
            className="text-sm text-gray-600 border border-gray-300 rounded-lg px-4 py-2">
            Done
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {sections.map((section, idx) => (
          <div key={idx} className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-xs text-gray-400 font-mono w-6 text-center">{section.order}</span>
              <input
                value={section.name}
                onChange={e => updateSection(idx, 'name', e.target.value)}
                className="font-medium text-gray-900 text-sm border-none outline-none flex-1 bg-transparent"
                placeholder="Section name"
              />
              <div className="flex gap-2">
                <button onClick={() => handleImprove(idx)} disabled={improvingIdx === idx || !section.content.trim()}
                  className="text-xs text-blue-600 hover:text-blue-800 border border-blue-200 rounded px-2 py-1 disabled:opacity-40">
                  {improvingIdx === idx ? 'Improving…' : 'AI Improve'}
                </button>
                <button onClick={() => removeSection(idx)}
                  className="text-xs text-red-500 hover:text-red-700 border border-red-200 rounded px-2 py-1">
                  Remove
                </button>
              </div>
            </div>
            <textarea
              value={section.content}
              onChange={e => updateSection(idx, 'content', e.target.value)}
              rows={6}
              className={inputCls}
              placeholder="Section content…"
            />
          </div>
        ))}
      </div>

      <div className="mt-4">
        <button onClick={addSection}
          className="text-sm text-blue-600 hover:text-blue-800 border border-blue-200 rounded-lg px-4 py-2">
          + Add Section
        </button>
      </div>

      <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-6">
        Review recommended for high-value contracts. System templates are not formally lawyer-validated.
      </p>
    </div>
  )
}
```

- [ ] **Step 2: Start dev server, create a contract via System Template path, verify you land on the editor**

```bash
npm run dev
```

Navigate to `/contracts/new` → System Template → fill form → submit. Confirm redirect to `/contracts/[id]/edit` with section cards pre-populated from the template.

- [ ] **Step 3: Commit**

```bash
git add app/\(dashboard\)/contracts/\[id\]/edit/
git commit -m "feat: section editor UI — editable section cards with AI improve button"
```

---

## Task 12: /drafting page

**Files:**
- Create: `app/(dashboard)/drafting/page.tsx`

- [ ] **Step 1: Create the drafting page**

```tsx
// app/(dashboard)/drafting/page.tsx
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import type { LegalApprovalStatus } from '@prisma/client'

const STATUS_LABELS: Record<LegalApprovalStatus, string> = {
  NOT_REQUIRED: 'Ready',
  PENDING: 'Pending Review',
  APPROVED: 'Approved',
}

const STATUS_COLORS: Record<LegalApprovalStatus, string> = {
  NOT_REQUIRED: 'bg-gray-100 text-gray-700',
  PENDING: 'bg-amber-100 text-amber-700',
  APPROVED: 'bg-green-100 text-green-700',
}

export default async function DraftingPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) notFound()

  const contracts = await prisma.contract.findMany({
    where: { workspaceId: member.workspaceId, status: 'DRAFT' },
    include: { counterparty: { select: { name: true } }, sections: { select: { id: true } } },
    orderBy: { updatedAt: 'desc' },
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">AI Drafting</h1>
        <Link href="/contracts/new"
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg px-4 py-2 text-sm">
          + New Contract
        </Link>
      </div>

      {contracts.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <p className="text-gray-500 text-sm">No draft contracts yet.</p>
          <Link href="/contracts/new" className="mt-4 inline-block text-sm text-blue-600 hover:underline">
            Create your first contract →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {contracts.map((c) => (
            <Link key={c.id} href={`/contracts/${c.id}/edit`}
              className="block bg-white border border-gray-200 hover:border-blue-300 rounded-xl p-5 transition-colors">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">{c.title}</p>
                  <p className="text-sm text-gray-500 mt-1">{c.counterparty.name} · {c.sections.length} sections</p>
                </div>
                <span className={`text-xs font-medium px-2 py-1 rounded-full ${STATUS_COLORS[c.legalApprovalStatus]}`}>
                  {STATUS_LABELS[c.legalApprovalStatus]}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Verify the page loads**

Visit `http://localhost:3000/drafting`. Confirm it renders (sidebar already has the link).

- [ ] **Step 3: Commit**

```bash
git add app/\(dashboard\)/drafting/page.tsx
git commit -m "feat: /drafting page — draft contracts list with legal approval status"
```

---

## Task 13: /lawyer page + /settings/workflow page

**Files:**
- Create: `app/(dashboard)/lawyer/page.tsx`
- Create: `app/(dashboard)/settings/workflow/page.tsx`

- [ ] **Step 1: Create the legal review queue page**

```tsx
// app/(dashboard)/lawyer/page.tsx
'use client'

import { useTransition, useState } from 'react'
import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { approveLegalReview } from '@/lib/legal/approval'
import { sendLegalApprovedEmail } from '@/lib/email/legal-notifications'
import Link from 'next/link'

// Server component wrapper to fetch data
async function getLawyerPageData() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member || !member.canApproveLegal) return null

  const pendingContracts = await prisma.contract.findMany({
    where: { workspaceId: member.workspaceId, legalApprovalStatus: 'PENDING', legalApproverId: member.id },
    include: {
      counterparty: { select: { name: true } },
      owner: { select: { userId: true } },
      sections: { orderBy: { order: 'asc' } },
    },
    orderBy: { updatedAt: 'desc' },
  })

  return { member, pendingContracts }
}

export default async function LawyerPage() {
  const data = await getLawyerPageData()
  if (!data) return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-4">Legal Review Queue</h1>
      <p className="text-sm text-gray-500">You do not have legal approver permissions. Contact your workspace admin.</p>
    </div>
  )

  const { pendingContracts } = data

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Legal Review Queue</h1>

      {pendingContracts.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <p className="text-gray-500 text-sm">No contracts pending your review.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {pendingContracts.map((contract) => (
            <ReviewCard key={contract.id} contract={contract} />
          ))}
        </div>
      )}
    </div>
  )
}

function ReviewCard({ contract }: { contract: {
  id: string; title: string; sections: { order: number; name: string; content: string }[];
  counterparty: { name: string }; owner: { userId: string }
}}) {
  const [isPending, startTransition] = useTransition()
  const [approved, setApproved] = useState(false)

  async function handleApprove() {
    startTransition(async () => {
      await approveLegalReview(contract.id)
      setApproved(true)
    })
  }

  if (approved) return (
    <div className="bg-green-50 border border-green-200 rounded-xl p-5">
      <p className="text-green-700 font-medium">✓ {contract.title} — Approved</p>
    </div>
  )

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="font-semibold text-gray-900">{contract.title}</h2>
          <p className="text-sm text-gray-500">{contract.counterparty.name}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/contracts/${contract.id}/edit`}
            className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 text-gray-600 hover:text-gray-900">
            Edit Sections
          </Link>
          <button onClick={handleApprove} disabled={isPending}
            className="text-sm bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-medium rounded-lg px-4 py-1.5">
            {isPending ? 'Approving…' : 'Approve'}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {contract.sections.map((s) => (
          <div key={s.order} className="border-t border-gray-100 pt-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{s.name}</p>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{s.content}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Create the admin workflow settings page**

```tsx
// app/(dashboard)/settings/workflow/page.tsx
'use client'

import { useTransition, useState } from 'react'
import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { upsertWorkflowRule, getWorkflowRules } from '@/lib/workflow/rules'
import type { ContractCategory } from '@prisma/client'

const CATEGORIES: { value: ContractCategory; label: string }[] = [
  { value: 'VENDOR_SUPPLIER', label: 'Vendor / Supplier' },
  { value: 'CLIENT_CUSTOMER', label: 'Client / Customer' },
  { value: 'DISTRIBUTION_RESELLER', label: 'Distribution / Reseller' },
  { value: 'LOAN_FINANCING', label: 'Loan / Financing' },
  { value: 'EMPLOYMENT', label: 'Employment' },
  { value: 'CONTRACTOR_FREELANCER', label: 'Contractor / Freelancer' },
  { value: 'NDA', label: 'NDA' },
  { value: 'TERMINATION_SETTLEMENT', label: 'Termination / Settlement' },
  { value: 'LEASE_TENANCY', label: 'Lease / Tenancy' },
  { value: 'PARTNERSHIP_JV', label: 'Partnership / JV' },
  { value: 'SHAREHOLDER_GOVERNANCE', label: 'Shareholder / Governance' },
  { value: 'OTHER', label: 'Other' },
]

async function getPageData() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member || member.role !== 'admin') return null

  const rules = await getWorkflowRules(member.workspaceId)
  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: member.workspaceId },
    select: { id: true, userId: true, canApproveLegal: true },
  })

  return { workspaceId: member.workspaceId, rules, members }
}

export default async function WorkflowSettingsPage() {
  const data = await getPageData()
  if (!data) return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-4">Workflow Rules</h1>
      <p className="text-sm text-gray-500">Admin access required.</p>
    </div>
  )

  const rulesMap = new Map(data.rules.map(r => [r.category, r.requiresLegalApproval]))

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-2">Workflow Rules</h1>
      <p className="text-sm text-gray-500 mb-6">
        Set which contract categories require legal approval before use. Users can request overrides per contract.
      </p>

      <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
        {CATEGORIES.map((cat) => (
          <WorkflowRuleRow
            key={cat.value}
            category={cat.value}
            label={cat.label}
            initialRequired={rulesMap.get(cat.value) ?? false}
            workspaceId={data.workspaceId}
          />
        ))}
      </div>
    </div>
  )
}

function WorkflowRuleRow({
  category, label, initialRequired, workspaceId,
}: {
  category: ContractCategory; label: string; initialRequired: boolean; workspaceId: string
}) {
  const [required, setRequired] = useState(initialRequired)
  const [isPending, startTransition] = useTransition()

  function toggle() {
    const newVal = !required
    setRequired(newVal)
    startTransition(async () => {
      await upsertWorkflowRule(workspaceId, category, newVal)
    })
  }

  return (
    <div className="flex items-center justify-between px-5 py-4">
      <span className="text-sm text-gray-700">{label}</span>
      <div className="flex items-center gap-3">
        {isPending && <span className="text-xs text-gray-400">Saving…</span>}
        <button
          onClick={toggle}
          disabled={isPending}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${required ? 'bg-blue-600' : 'bg-gray-200'}`}
        >
          <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${required ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Verify both pages load**

Visit `http://localhost:3000/lawyer` and `http://localhost:3000/settings/workflow`. Confirm no 404s or crashes.

- [ ] **Step 4: Commit**

```bash
git add app/\(dashboard\)/lawyer/page.tsx app/\(dashboard\)/settings/workflow/
git commit -m "feat: /lawyer review queue + /settings/workflow admin config pages"
```

---

## Task 14: PDF download route

**Files:**
- Create: `app/api/contracts/[id]/pdf/route.ts`
- Create: `lib/pdf/contract-pdf.tsx`

- [ ] **Step 1: Create the PDF document component**

```tsx
// lib/pdf/contract-pdf.tsx
import React from 'react'
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer'
import type { ContractSection } from '@prisma/client'
import type { LegalApprovalStatus } from '@prisma/client'

const styles = StyleSheet.create({
  page: { padding: 56, fontSize: 11, fontFamily: 'Helvetica', color: '#1a1a1a' },
  header: { marginBottom: 24 },
  title: { fontSize: 18, fontFamily: 'Helvetica-Bold', marginBottom: 6 },
  meta: { fontSize: 10, color: '#555', marginBottom: 4 },
  divider: { borderBottom: '1pt solid #ddd', marginVertical: 16 },
  sectionName: { fontSize: 11, fontFamily: 'Helvetica-Bold', marginBottom: 6, color: '#333' },
  sectionContent: { fontSize: 10, lineHeight: 1.6, color: '#444', marginBottom: 16 },
  footer: { position: 'absolute', bottom: 40, left: 56, right: 56, fontSize: 9, color: '#777', borderTop: '1pt solid #eee', paddingTop: 8 },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between' },
  brand: { fontSize: 9, color: '#aaa' },
})

const FOOTER_LABELS: Record<LegalApprovalStatus, string> = {
  NOT_REQUIRED: 'Draft — Legal Review Not Required',
  PENDING: 'Draft — Pending Legal Review',
  APPROVED: '',
}

type Props = {
  title: string
  category: string
  counterpartyName: string
  createdAt: Date
  sections: Pick<ContractSection, 'order' | 'name' | 'content'>[]
  legalApprovalStatus: LegalApprovalStatus
  legalApprovedAt: Date | null
  approverName?: string
}

export function ContractPdf({
  title, category, counterpartyName, createdAt, sections, legalApprovalStatus, legalApprovedAt, approverName,
}: Props) {
  const footerText = legalApprovalStatus === 'APPROVED' && legalApprovedAt
    ? `Legally Approved on ${legalApprovedAt.toLocaleDateString('en-NG')}${approverName ? ` by ${approverName}` : ''}`
    : FOOTER_LABELS[legalApprovalStatus]

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.meta}>
            {category.replace(/_/g, ' ')} · {counterpartyName} · Generated {createdAt.toLocaleDateString('en-NG')}
          </Text>
        </View>

        <View style={styles.divider} />

        {sections.map((s) => (
          <View key={s.order}>
            <Text style={styles.sectionName}>{s.name}</Text>
            <Text style={styles.sectionContent}>{s.content}</Text>
          </View>
        ))}

        <View style={styles.divider} />

        <View style={styles.footer} fixed>
          <View style={styles.footerRow}>
            <Text>{footerText}</Text>
            <Text style={styles.brand}>Contractly</Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}
```

- [ ] **Step 2: Create the PDF route handler**

```typescript
// app/api/contracts/[id]/pdf/route.ts
import { NextResponse } from 'next/server'
import { renderToBuffer } from '@react-pdf/renderer'
import React from 'react'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { ContractPdf } from '@/lib/pdf/contract-pdf'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new NextResponse('Unauthorized', { status: 401 })

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) return new NextResponse('Forbidden', { status: 403 })

  const contract = await prisma.contract.findUnique({
    where: { id, workspaceId: member.workspaceId },
    include: {
      counterparty: { select: { name: true } },
      sections: { orderBy: { order: 'asc' } },
      legalApprover: { select: { userId: true } },
    },
  })
  if (!contract) return new NextResponse('Not Found', { status: 404 })

  const buffer = await renderToBuffer(
    React.createElement(ContractPdf, {
      title: contract.title,
      category: contract.category,
      counterpartyName: contract.counterparty.name,
      createdAt: contract.createdAt,
      sections: contract.sections,
      legalApprovalStatus: contract.legalApprovalStatus,
      legalApprovedAt: contract.legalApprovedAt,
    })
  )

  const filename = `${contract.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.pdf`
  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
```

- [ ] **Step 3: Add a "Download PDF" button to the contract detail header**

Open `components/contract-detail.tsx`. Find this block (the closing of the header flex container, around line 163):

```tsx
          </div>
        </div>
      </div>
    </div>
        {/* Tabs */}
```

Specifically find the closing `</div>` of the `flex items-start justify-between` div (the header row), and replace the inner closing structure to add a PDF button:

```tsx
            <div className="flex-1 min-w-0">
              {/* ...existing content: StatusBadge, title, metadata items... */}
            </div>
            <a
              href={`/api/contracts/${contract.id}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 shrink-0 px-3 py-1.5 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors"
              style={{ fontSize: '13px' }}
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </a>
```

The `Download` icon is already imported at the top of the file. Add the `<a>` tag as a sibling of the `flex-1 min-w-0` div inside the `flex items-start justify-between gap-4` container.

- [ ] **Step 4: Verify PDF download**

```bash
npm run dev
```

Open a contract that has sections. Click "Download PDF". Confirm the browser downloads a `.pdf` file and it opens correctly with sections and a footer.

- [ ] **Step 5: Commit**

```bash
git add lib/pdf/ app/api/contracts/
git commit -m "feat: PDF download route using @react-pdf/renderer"
```

---

## Full test run

- [ ] **Run the full test suite**

```bash
npm test
```

Expected: all tests pass. Fix any regressions before the next step.

- [ ] **Run a production build**

```bash
npm run build
```

Expected: no TypeScript errors, no build failures.

- [ ] **Final commit if clean**

```bash
git add -A
git commit -m "chore: final clean-up — all tests green, build clean"
```
