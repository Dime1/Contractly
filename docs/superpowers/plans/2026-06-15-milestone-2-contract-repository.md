# Milestone 2 — Contract Repository (CRUD) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `Contract`, `Counterparty`, and `StatusEvent` Prisma models; build the `/contracts` list, `/contracts/new` creation form, and `/contracts/[id]` detail view — giving users a place to create and view contracts scoped to their workspace.

**Architecture:** Prisma enums drive contract status, category, and renewal type. A `lib/db/contracts.ts` module provides workspace-scoped read helpers for Server Components. A `lib/contracts/actions.ts` Server Action (`createContract`) handles all mutations (TDD). All new tables get RLS policies matching the Milestone 1 pattern. Counterparty is created inline with the contract via Prisma nested create.

**Tech Stack:** Prisma 6, Next.js 16 App Router, TypeScript strict, Tailwind CSS v4, Jest 30, `useActionState` (React 19)

---

## Files Created / Modified

```
/Users/dimeji/docs/Contractly/
├── prisma/
│   ├── schema.prisma                                 # MODIFY — add enums + Contract, Counterparty, StatusEvent
│   └── migrations/
│       ├── *_add_contract_models/                    # NEW — auto-generated
│       └── *_rls_contracts/                          # NEW — raw SQL RLS migration
├── lib/
│   ├── db/
│   │   └── contracts.ts                              # NEW — workspace-scoped read helpers
│   └── contracts/
│       ├── actions.ts                                # NEW — createContract server action
│       └── actions.test.ts                           # NEW — TDD tests
└── app/
    └── (dashboard)/
        └── contracts/
            ├── page.tsx                              # NEW — list view
            ├── new/
            │   └── page.tsx                          # NEW — creation form (Client Component)
            └── [id]/
                └── page.tsx                          # NEW — detail view
```

---

## Task 1: Prisma schema — Contract, Counterparty, StatusEvent models

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Replace prisma/schema.prisma with the full schema**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

model Workspace {
  id             String            @id @default(cuid())
  name           String
  createdAt      DateTime          @default(now()) @map("created_at")
  members        WorkspaceMember[]
  contracts      Contract[]
  counterparties Counterparty[]

  @@map("workspaces")
}

model WorkspaceMember {
  id          String     @id @default(cuid())
  workspaceId String     @map("workspace_id")
  userId      String     @map("user_id")
  role        String     @default("member")
  createdAt   DateTime   @default(now()) @map("created_at")

  workspace      Workspace  @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  ownedContracts Contract[]

  @@unique([workspaceId, userId])
  @@index([userId])
  @@map("workspace_members")
}

enum ContractStatus {
  DRAFT
  PENDING_SIGNATURE
  ACTIVE
  INACTIVE_EXPIRED
  INACTIVE_TERMINATED
  INACTIVE_SUPERSEDED
  ARCHIVED
}

enum ContractCategory {
  VENDOR_SUPPLIER
  CLIENT_CUSTOMER
  DISTRIBUTION_RESELLER
  LOAN_FINANCING
  EMPLOYMENT
  CONTRACTOR_FREELANCER
  NDA
  TERMINATION_SETTLEMENT
  LEASE_TENANCY
  PARTNERSHIP_JV
  SHAREHOLDER_GOVERNANCE
  OTHER
}

enum RenewalType {
  MANUAL
  AUTO_EVERGREEN
  FIXED_TERM
  ONE_TIME
}

enum CounterpartyRole {
  CLIENT
  VENDOR
  EMPLOYEE
  CONTRACTOR
  LANDLORD
  PARTNER
  OTHER
}

model Counterparty {
  id          String           @id @default(cuid())
  workspaceId String           @map("workspace_id")
  name        String
  contactInfo String?          @map("contact_info")
  role        CounterpartyRole

  workspace   Workspace        @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  contracts   Contract[]

  @@index([workspaceId])
  @@map("counterparties")
}

model Contract {
  id                String           @id @default(cuid())
  workspaceId       String           @map("workspace_id")
  title             String
  category          ContractCategory
  counterpartyId    String           @map("counterparty_id")
  status            ContractStatus   @default(DRAFT)
  effectiveDate     DateTime         @map("effective_date")
  endDate           DateTime?        @map("end_date")
  termLengthMonths  Int?             @map("term_length_months")
  renewalType       RenewalType      @map("renewal_type")
  noticePeriodDays  Int              @default(30) @map("notice_period_days")
  contractValueKobo Int?             @map("contract_value_kobo")
  fileUrl           String?          @map("file_url")
  ownerId           String           @map("owner_id")
  createdAt         DateTime         @default(now()) @map("created_at")
  updatedAt         DateTime         @updatedAt @map("updated_at")

  workspace    Workspace       @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  counterparty Counterparty    @relation(fields: [counterpartyId], references: [id])
  owner        WorkspaceMember @relation(fields: [ownerId], references: [id])
  statusEvents StatusEvent[]

  @@index([workspaceId])
  @@index([status])
  @@map("contracts")
}

model StatusEvent {
  id                String          @id @default(cuid())
  contractId        String          @map("contract_id")
  fromStatus        ContractStatus? @map("from_status")
  toStatus          ContractStatus  @map("to_status")
  triggeredBy       String          @map("triggered_by")
  triggeredByUserId String?         @map("triggered_by_user_id")
  note              String?
  createdAt         DateTime        @default(now()) @map("created_at")

  contract          Contract        @relation(fields: [contractId], references: [id], onDelete: Cascade)

  @@index([contractId])
  @@map("status_events")
}
```

- [ ] **Step 2: Run the migration**

```bash
cd /Users/dimeji/docs/Contractly && npx prisma migrate dev --name add_contract_models
```

Expected output includes:
```
✔ Generated Prisma Client
The following migration(s) have been applied:
  migrations/20260615XXXXXX_add_contract_models/migration.sql
```

- [ ] **Step 3: Verify TypeScript compiles with new types**

```bash
cd /Users/dimeji/docs/Contractly && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add prisma/
git commit -m "feat: add Contract, Counterparty, StatusEvent Prisma models"
```

---

## Task 2: lib/db/contracts.ts — workspace-scoped query helpers

**Files:**
- Create: `lib/db/contracts.ts`

These functions are called by Server Components (pages) to read data. They always filter by `workspaceId` to enforce workspace isolation.

- [ ] **Step 1: Create lib/db/contracts.ts**

```typescript
import { prisma } from './client'

export async function getContractsByWorkspace(workspaceId: string) {
  return prisma.contract.findMany({
    where: { workspaceId },
    include: { counterparty: true },
    orderBy: { createdAt: 'desc' },
  })
}

export async function getContractById(id: string, workspaceId: string) {
  return prisma.contract.findFirst({
    where: { id, workspaceId },
    include: {
      counterparty: true,
      owner: true,
      statusEvents: { orderBy: { createdAt: 'desc' } },
    },
  })
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd /Users/dimeji/docs/Contractly && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/db/contracts.ts
git commit -m "feat: workspace-scoped contract query helpers"
```

---

## Task 3: lib/contracts/actions.ts — createContract server action (TDD)

**Files:**
- Create: `lib/contracts/actions.ts`
- Create: `lib/contracts/actions.test.ts`

The `createContract` action:
1. Verifies the user is authenticated via Supabase
2. Gets the user's `WorkspaceMember` (which carries `workspaceId` and the member's `id` as `ownerId`)
3. Creates the `Counterparty`, `Contract`, and initial `StatusEvent` in a single Prisma nested create
4. Redirects to `/contracts/[id]` on success

Currency input is in NGN (e.g. `"50000"` = ₦50,000); stored as kobo integer (5000000). `notice_period_days` defaults to 30 if blank.

`redirect()` in Next.js throws internally — tests catch it as `Error('REDIRECT:/contracts/ct-1')`.

- [ ] **Step 1: Create lib/contracts/actions.test.ts**

```typescript
import { createContract } from './actions'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import type { ContractCategory, RenewalType, CounterpartyRole } from '@prisma/client'

jest.mock('@/lib/auth/session')
jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    contract: { create: jest.fn() },
  },
}))
jest.mock('next/navigation', () => ({
  redirect: jest.fn().mockImplementation((url: string) => {
    throw new Error(`REDIRECT:${url}`)
  }),
}))

const mockAuth = { getUser: jest.fn() }

beforeEach(() => {
  jest.mocked(createSupabaseServerClient).mockResolvedValue(
    { auth: mockAuth } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>
  )
})

function makeFormData(fields: Record<string, string>): FormData {
  const fd = new FormData()
  Object.entries(fields).forEach(([k, v]) => fd.set(k, v))
  return fd
}

const validFormData = {
  title: 'Vendor Agreement',
  category: 'VENDOR_SUPPLIER' as ContractCategory,
  counterparty_name: 'Acme Ltd',
  counterparty_role: 'VENDOR' as CounterpartyRole,
  counterparty_contact: '',
  effective_date: '2026-01-01',
  end_date: '2027-01-01',
  term_length_months: '',
  renewal_type: 'MANUAL' as RenewalType,
  notice_period_days: '30',
  contract_value: '500000',
}

const mockMember = {
  id: 'wm-1',
  workspaceId: 'ws-1',
  userId: 'uid-1',
  role: 'member',
  createdAt: new Date(),
}

const mockContract = {
  id: 'ct-1',
  workspaceId: 'ws-1',
  title: 'Vendor Agreement',
  category: 'VENDOR_SUPPLIER' as ContractCategory,
  counterpartyId: 'cp-1',
  status: 'DRAFT' as const,
  effectiveDate: new Date('2026-01-01'),
  endDate: new Date('2027-01-01'),
  termLengthMonths: null,
  renewalType: 'MANUAL' as RenewalType,
  noticePeriodDays: 30,
  contractValueKobo: 50000000,
  fileUrl: null,
  ownerId: 'wm-1',
  createdAt: new Date(),
  updatedAt: new Date(),
}

describe('createContract', () => {
  it('returns error when user is not authenticated', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null } })
    const result = await createContract(null, makeFormData(validFormData))
    expect(result).toEqual({ error: 'Not authenticated.' })
  })

  it('returns error when workspace is not found', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(null)
    const result = await createContract(null, makeFormData(validFormData))
    expect(result).toEqual({ error: 'Workspace not found.' })
  })

  it('creates contract with counterparty and status event then redirects', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.create).mockResolvedValue(mockContract)

    await expect(
      createContract(null, makeFormData(validFormData))
    ).rejects.toThrow('REDIRECT:/contracts/ct-1')

    expect(prisma.contract.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: 'ws-1',
        title: 'Vendor Agreement',
        category: 'VENDOR_SUPPLIER',
        counterparty: {
          create: expect.objectContaining({
            workspaceId: 'ws-1',
            name: 'Acme Ltd',
            role: 'VENDOR',
          }),
        },
        renewalType: 'MANUAL',
        noticePeriodDays: 30,
        contractValueKobo: 50000000,
        ownerId: 'wm-1',
        statusEvents: {
          create: expect.objectContaining({
            toStatus: 'DRAFT',
            triggeredBy: 'user',
            triggeredByUserId: 'uid-1',
          }),
        },
      }),
    })
  })

  it('converts contract value from NGN to kobo', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.create).mockResolvedValue(mockContract)

    await expect(
      createContract(null, makeFormData({ ...validFormData, contract_value: '1000' }))
    ).rejects.toThrow('REDIRECT:/contracts/ct-1')

    expect(prisma.contract.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ contractValueKobo: 100000 }),
      })
    )
  })

  it('returns error when Prisma throws', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.create).mockRejectedValue(new Error('DB error'))

    const result = await createContract(null, makeFormData(validFormData))
    expect(result).toEqual({ error: 'Failed to create contract. Please try again.' })
  })
})
```

- [ ] **Step 2: Run tests — confirm they fail**

```bash
cd /Users/dimeji/docs/Contractly && npm test lib/contracts/actions
```

Expected: `Cannot find module './actions'`

- [ ] **Step 3: Create lib/contracts/actions.ts**

```typescript
'use server'

import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import type { ContractCategory, RenewalType, CounterpartyRole } from '@prisma/client'

type ActionState = { error: string } | null

export async function createContract(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated.' }

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  })
  if (!member) return { error: 'Workspace not found.' }

  const title = formData.get('title') as string
  const category = formData.get('category') as ContractCategory
  const counterpartyName = formData.get('counterparty_name') as string
  const counterpartyRole = formData.get('counterparty_role') as CounterpartyRole
  const counterpartyContact = formData.get('counterparty_contact') as string
  const effectiveDateStr = formData.get('effective_date') as string
  const endDateStr = formData.get('end_date') as string
  const termLengthStr = formData.get('term_length_months') as string
  const renewalType = formData.get('renewal_type') as RenewalType
  const noticePeriodStr = formData.get('notice_period_days') as string
  const contractValueStr = formData.get('contract_value') as string

  if (!title || !category || !counterpartyName || !counterpartyRole || !effectiveDateStr || !renewalType) {
    return { error: 'Please fill in all required fields.' }
  }

  let contractId: string
  try {
    const contract = await prisma.contract.create({
      data: {
        workspaceId: member.workspaceId,
        title,
        category,
        counterparty: {
          create: {
            workspaceId: member.workspaceId,
            name: counterpartyName,
            role: counterpartyRole,
            contactInfo: counterpartyContact || null,
          },
        },
        renewalType,
        effectiveDate: new Date(effectiveDateStr),
        endDate: endDateStr ? new Date(endDateStr) : null,
        termLengthMonths: termLengthStr ? parseInt(termLengthStr, 10) : null,
        noticePeriodDays: noticePeriodStr ? parseInt(noticePeriodStr, 10) : 30,
        contractValueKobo: contractValueStr
          ? Math.round(parseFloat(contractValueStr) * 100)
          : null,
        ownerId: member.id,
        statusEvents: {
          create: {
            toStatus: 'DRAFT',
            triggeredBy: 'user',
            triggeredByUserId: user.id,
          },
        },
      },
    })
    contractId = contract.id
  } catch (e) {
    console.error('[createContract]', e)
    return { error: 'Failed to create contract. Please try again.' }
  }

  redirect(`/contracts/${contractId}`)
}
```

- [ ] **Step 4: Run tests — confirm they pass**

```bash
cd /Users/dimeji/docs/Contractly && npm test lib/contracts/actions
```

Expected:
```
PASS lib/contracts/actions.test.ts
  createContract
    ✓ returns error when user is not authenticated
    ✓ returns error when workspace is not found
    ✓ creates contract with counterparty and status event then redirects
    ✓ converts contract value from NGN to kobo
    ✓ returns error when Prisma throws
Tests: 5 passed, 5 total
```

If any test fails, debug `actions.ts` until all pass. Do NOT modify the test file.

- [ ] **Step 5: Run the full suite to confirm no regressions**

```bash
cd /Users/dimeji/docs/Contractly && npm test
```

Expected: all previous tests (12) plus 5 new = 17 total, 0 failures.

- [ ] **Step 6: Commit**

```bash
git add lib/contracts/
git commit -m "feat: createContract server action (TDD)"
```

---

## Task 4: /contracts list page

**Files:**
- Create: `app/(dashboard)/contracts/page.tsx`

Server Component. Fetches the user's workspace contracts and renders a list with links to each contract's detail page, or an empty state.

- [ ] **Step 1: Create app/(dashboard)/contracts/page.tsx**

```typescript
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractsByWorkspace } from '@/lib/db/contracts'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  PENDING_SIGNATURE: 'Pending Signature',
  ACTIVE: 'Active',
  INACTIVE_EXPIRED: 'Inactive – Expired',
  INACTIVE_TERMINATED: 'Inactive – Terminated',
  INACTIVE_SUPERSEDED: 'Inactive – Superseded',
  ARCHIVED: 'Archived',
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  PENDING_SIGNATURE: 'bg-yellow-100 text-yellow-700',
  ACTIVE: 'bg-green-100 text-green-700',
  INACTIVE_EXPIRED: 'bg-red-100 text-red-600',
  INACTIVE_TERMINATED: 'bg-red-100 text-red-600',
  INACTIVE_SUPERSEDED: 'bg-gray-100 text-gray-500',
  ARCHIVED: 'bg-gray-100 text-gray-500',
}

export default async function ContractsPage() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  })
  if (!member) redirect('/login')

  const contracts = await getContractsByWorkspace(member.workspaceId)

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Contracts</h1>
        <Link
          href="/contracts/new"
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg px-4 py-2"
        >
          + New Contract
        </Link>
      </div>

      {contracts.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-gray-300 rounded-xl">
          <p className="text-gray-500 mb-4">No contracts yet.</p>
          <Link
            href="/contracts/new"
            className="text-blue-600 hover:underline text-sm"
          >
            Create your first contract
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
          {contracts.map((contract) => (
            <Link
              key={contract.id}
              href={`/contracts/${contract.id}`}
              className="flex items-center justify-between px-6 py-4 hover:bg-gray-50"
            >
              <div>
                <p className="text-sm font-medium text-gray-900">{contract.title}</p>
                <p className="text-xs text-gray-500 mt-0.5">{contract.counterparty.name}</p>
              </div>
              <span
                className={`text-xs font-medium px-2 py-1 rounded-full ${
                  STATUS_COLORS[contract.status] ?? 'bg-gray-100 text-gray-600'
                }`}
              >
                {STATUS_LABELS[contract.status] ?? contract.status}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Verify build**

```bash
cd /Users/dimeji/docs/Contractly && npm run build 2>&1 | tail -20
```

Expected: `/contracts` appears as a dynamic route (`ƒ`), build succeeds.

- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/contracts/page.tsx"
git commit -m "feat: contracts list page"
```

---

## Task 5: /contracts/new — creation form

**Files:**
- Create: `app/(dashboard)/contracts/new/page.tsx`

Client Component. Uses `useActionState(createContract, null)` for inline error display. The form has two sections: Contract Details and Counterparty. On success, the action redirects to `/contracts/[id]` automatically.

- [ ] **Step 1: Create app/(dashboard)/contracts/new/page.tsx**

```typescript
'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { createContract } from '@/lib/contracts/actions'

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

const inputCls =
  'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'
const labelCls = 'block text-sm font-medium text-gray-700 mb-1'
const selectCls = inputCls + ' bg-white'

export default function NewContractPage() {
  const [state, formAction, pending] = useActionState(createContract, null)

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">New Contract</h1>
        <Link href="/contracts" className="text-sm text-gray-500 hover:text-gray-700">
          ← Back
        </Link>
      </div>

      <form action={formAction} className="space-y-8">
        {state?.error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {state.error}
          </p>
        )}

        {/* Contract Details */}
        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">
            Contract Details
          </h2>

          <div>
            <label htmlFor="title" className={labelCls}>
              Title <span className="text-red-500">*</span>
            </label>
            <input id="title" name="title" type="text" required className={inputCls} />
          </div>

          <div>
            <label htmlFor="category" className={labelCls}>
              Category <span className="text-red-500">*</span>
            </label>
            <select id="category" name="category" required className={selectCls}>
              <option value="">Select a category</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="effective_date" className={labelCls}>
                Effective Date <span className="text-red-500">*</span>
              </label>
              <input
                id="effective_date"
                name="effective_date"
                type="date"
                required
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="end_date" className={labelCls}>
                End Date
              </label>
              <input id="end_date" name="end_date" type="date" className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="term_length_months" className={labelCls}>
                Term Length (months)
              </label>
              <input
                id="term_length_months"
                name="term_length_months"
                type="number"
                min="1"
                className={inputCls}
                placeholder="e.g. 12"
              />
              <p className="mt-1 text-xs text-gray-400">
                Use if no fixed end date
              </p>
            </div>
            <div>
              <label htmlFor="notice_period_days" className={labelCls}>
                Notice Period (days)
              </label>
              <input
                id="notice_period_days"
                name="notice_period_days"
                type="number"
                min="0"
                defaultValue="30"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="renewal_type" className={labelCls}>
              Renewal Type <span className="text-red-500">*</span>
            </label>
            <select id="renewal_type" name="renewal_type" required className={selectCls}>
              <option value="">Select renewal type</option>
              {RENEWAL_TYPES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="contract_value" className={labelCls}>
              Contract Value (₦)
            </label>
            <input
              id="contract_value"
              name="contract_value"
              type="number"
              min="0"
              step="0.01"
              className={inputCls}
              placeholder="e.g. 500000"
            />
          </div>
        </section>

        {/* Counterparty */}
        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">
            Counterparty
          </h2>

          <div>
            <label htmlFor="counterparty_name" className={labelCls}>
              Name <span className="text-red-500">*</span>
            </label>
            <input
              id="counterparty_name"
              name="counterparty_name"
              type="text"
              required
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="counterparty_role" className={labelCls}>
              Role <span className="text-red-500">*</span>
            </label>
            <select
              id="counterparty_role"
              name="counterparty_role"
              required
              className={selectCls}
            >
              <option value="">Select a role</option>
              {COUNTERPARTY_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="counterparty_contact" className={labelCls}>
              Contact Info
            </label>
            <input
              id="counterparty_contact"
              name="counterparty_contact"
              type="text"
              className={inputCls}
              placeholder="Email, phone, or address"
            />
          </div>
        </section>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={pending}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium rounded-lg px-6 py-2 text-sm"
          >
            {pending ? 'Creating…' : 'Create Contract'}
          </button>
          <Link
            href="/contracts"
            className="text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg px-4 py-2"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
```

- [ ] **Step 2: Verify build**

```bash
cd /Users/dimeji/docs/Contractly && npm run build 2>&1 | tail -20
```

Expected: `/contracts/new` appears in the build output, build succeeds.

- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/contracts/new/"
git commit -m "feat: new contract creation form"
```

---

## Task 6: /contracts/[id] — detail view

**Files:**
- Create: `app/(dashboard)/contracts/[id]/page.tsx`

Server Component. Fetches the contract by ID (scoped to the current user's workspace). Uses `notFound()` if the contract doesn't exist or belongs to another workspace. Displays all fields and the StatusEvent history.

- [ ] **Step 1: Create app/(dashboard)/contracts/[id]/page.tsx**

```typescript
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractById } from '@/lib/db/contracts'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  PENDING_SIGNATURE: 'Pending Signature',
  ACTIVE: 'Active',
  INACTIVE_EXPIRED: 'Inactive – Expired',
  INACTIVE_TERMINATED: 'Inactive – Terminated',
  INACTIVE_SUPERSEDED: 'Inactive – Superseded',
  ARCHIVED: 'Archived',
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  PENDING_SIGNATURE: 'bg-yellow-100 text-yellow-700',
  ACTIVE: 'bg-green-100 text-green-700',
  INACTIVE_EXPIRED: 'bg-red-100 text-red-600',
  INACTIVE_TERMINATED: 'bg-red-100 text-red-600',
  INACTIVE_SUPERSEDED: 'bg-gray-100 text-gray-500',
  ARCHIVED: 'bg-gray-100 text-gray-500',
}

const CATEGORY_LABELS: Record<string, string> = {
  VENDOR_SUPPLIER: 'Vendor / Supplier',
  CLIENT_CUSTOMER: 'Client / Customer',
  DISTRIBUTION_RESELLER: 'Distribution / Reseller',
  LOAN_FINANCING: 'Loan / Financing',
  EMPLOYMENT: 'Employment',
  CONTRACTOR_FREELANCER: 'Contractor / Freelancer',
  NDA: 'NDA',
  TERMINATION_SETTLEMENT: 'Termination / Settlement',
  LEASE_TENANCY: 'Lease / Tenancy',
  PARTNERSHIP_JV: 'Partnership / JV',
  SHAREHOLDER_GOVERNANCE: 'Shareholder / Governance',
  OTHER: 'Other',
}

const RENEWAL_LABELS: Record<string, string> = {
  MANUAL: 'Manual Renewal Required',
  AUTO_EVERGREEN: 'Auto-Renews Unless Cancelled',
  FIXED_TERM: 'Fixed Term (No Renewal)',
  ONE_TIME: 'One-Time / Project-Based',
}

const COUNTERPARTY_ROLE_LABELS: Record<string, string> = {
  CLIENT: 'Client',
  VENDOR: 'Vendor',
  EMPLOYEE: 'Employee',
  CONTRACTOR: 'Contractor',
  LANDLORD: 'Landlord',
  PARTNER: 'Partner',
  OTHER: 'Other',
}

function formatDate(date: Date | null): string {
  if (!date) return '—'
  return new Intl.DateTimeFormat('en-NG', {
    timeZone: 'Africa/Lagos',
    dateStyle: 'medium',
  }).format(date)
}

function formatNaira(kobo: number | null): string {
  if (kobo === null) return '—'
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
  }).format(kobo / 100)
}

export default async function ContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  })
  if (!member) redirect('/login')

  const contract = await getContractById(id, member.workspaceId)
  if (!contract) notFound()

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link
            href="/contracts"
            className="text-xs text-gray-400 hover:text-gray-600 mb-1 inline-block"
          >
            ← Contracts
          </Link>
          <h1 className="text-xl font-semibold text-gray-900">{contract.title}</h1>
        </div>
        <span
          className={`text-xs font-medium px-3 py-1 rounded-full ${
            STATUS_COLORS[contract.status] ?? 'bg-gray-100 text-gray-600'
          }`}
        >
          {STATUS_LABELS[contract.status] ?? contract.status}
        </span>
      </div>

      {/* Contract fields */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4 mb-6">
        <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">
          Details
        </h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <div>
            <dt className="text-gray-500">Category</dt>
            <dd className="font-medium text-gray-900">
              {CATEGORY_LABELS[contract.category] ?? contract.category}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Renewal Type</dt>
            <dd className="font-medium text-gray-900">
              {RENEWAL_LABELS[contract.renewalType] ?? contract.renewalType}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Effective Date</dt>
            <dd className="font-medium text-gray-900">
              {formatDate(contract.effectiveDate)}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">End Date</dt>
            <dd className="font-medium text-gray-900">
              {contract.endDate
                ? formatDate(contract.endDate)
                : contract.termLengthMonths
                ? `${contract.termLengthMonths} months`
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Notice Period</dt>
            <dd className="font-medium text-gray-900">
              {contract.noticePeriodDays} days
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Contract Value</dt>
            <dd className="font-medium text-gray-900">
              {formatNaira(contract.contractValueKobo)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Counterparty */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-2 mb-6">
        <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide mb-3">
          Counterparty
        </h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <div>
            <dt className="text-gray-500">Name</dt>
            <dd className="font-medium text-gray-900">{contract.counterparty.name}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Role</dt>
            <dd className="font-medium text-gray-900">
              {COUNTERPARTY_ROLE_LABELS[contract.counterparty.role] ??
                contract.counterparty.role}
            </dd>
          </div>
          {contract.counterparty.contactInfo && (
            <div className="col-span-2">
              <dt className="text-gray-500">Contact</dt>
              <dd className="font-medium text-gray-900">
                {contract.counterparty.contactInfo}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {/* Status history */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide mb-4">
          Status History
        </h2>
        <ol className="space-y-3">
          {contract.statusEvents.map((event) => (
            <li key={event.id} className="flex items-start gap-3 text-sm">
              <span className="mt-0.5 w-2 h-2 rounded-full bg-blue-400 flex-shrink-0" />
              <div>
                <p className="text-gray-700">
                  {event.fromStatus
                    ? `${STATUS_LABELS[event.fromStatus] ?? event.fromStatus} → `
                    : 'Created as '}
                  <span className="font-medium">
                    {STATUS_LABELS[event.toStatus] ?? event.toStatus}
                  </span>
                  {event.note && (
                    <span className="text-gray-500"> — {event.note}</span>
                  )}
                </p>
                <p className="text-xs text-gray-400">
                  {formatDate(event.createdAt)} ·{' '}
                  {event.triggeredBy === 'user' ? 'Manual' : 'System'}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Verify build**

```bash
cd /Users/dimeji/docs/Contractly && npm run build 2>&1 | tail -20
```

Expected: `/contracts/[id]` appears as a dynamic route (`ƒ`), build succeeds.

- [ ] **Step 3: Run full test suite**

```bash
cd /Users/dimeji/docs/Contractly && npm test
```

Expected: 17 tests pass (12 previous + 5 new contracts actions), 0 failures.

- [ ] **Step 4: Commit**

```bash
git add "app/(dashboard)/contracts/[id]/"
git commit -m "feat: contract detail page"
```

---

## Task 7: RLS — enable Row Level Security on contracts, counterparties, status_events

**Files:**
- Create: `prisma/migrations/YYYYMMDDHHMMSS_rls_contracts/migration.sql`

Same pattern as Milestone 1: create blank migration with `--create-only`, fill in SQL, apply with `prisma db execute` (Prisma shadow DB lacks `auth` schema), mark as applied.

- [ ] **Step 1: Create blank migration**

```bash
cd /Users/dimeji/docs/Contractly && npx prisma migrate dev --name rls_contracts --create-only
```

Expected: creates `prisma/migrations/YYYYMMDDHHMMSS_rls_contracts/migration.sql` with empty content.

- [ ] **Step 2: Fill in the migration SQL**

Open the generated file and replace its contents with:

```sql
-- Enable RLS on contract-related tables
ALTER TABLE "contracts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "counterparties" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "status_events" ENABLE ROW LEVEL SECURITY;

-- contracts: a user can SELECT/INSERT/UPDATE/DELETE contracts in their workspace
CREATE POLICY "contracts_workspace_member"
  ON "contracts"
  USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()::text
    )
  );

-- counterparties: same workspace membership check
CREATE POLICY "counterparties_workspace_member"
  ON "counterparties"
  USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = auth.uid()::text
    )
  );

-- status_events: accessible if the linked contract's workspace is the user's
CREATE POLICY "status_events_via_contract"
  ON "status_events"
  USING (
    contract_id IN (
      SELECT id FROM contracts
      WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members
        WHERE user_id = auth.uid()::text
      )
    )
  );
```

- [ ] **Step 3: Apply the migration directly (shadow DB lacks auth schema)**

```bash
cd /Users/dimeji/docs/Contractly && npx prisma db execute \
  --file "$(ls prisma/migrations | grep rls_contracts | tail -1 | xargs -I{} echo prisma/migrations/{}/migration.sql)" \
  --schema prisma/schema.prisma
```

If the above glob doesn't resolve, find the exact migration folder name first:

```bash
ls prisma/migrations/ | grep rls_contracts
# Copy the folder name, then run:
npx prisma db execute \
  --file prisma/migrations/20260615XXXXXX_rls_contracts/migration.sql \
  --schema prisma/schema.prisma
```

Expected: no error output.

- [ ] **Step 4: Mark migration as applied**

```bash
cd /Users/dimeji/docs/Contractly && npx prisma migrate resolve --applied "$(ls prisma/migrations | grep rls_contracts | tail -1)"
```

Expected: `Migration 20260615XXXXXX_rls_contracts marked as applied.`

- [ ] **Step 5: Verify migration status**

```bash
cd /Users/dimeji/docs/Contractly && npx prisma migrate status
```

Expected: `Database schema is up to date!`

- [ ] **Step 6: Commit**

```bash
git add prisma/migrations/
git commit -m "feat: enable RLS on contracts, counterparties, status_events"
```

---

## Task 8: Final verification

- [ ] **Step 1: Run full test suite**

```bash
cd /Users/dimeji/docs/Contractly && npm test
```

Expected: 17 tests pass, 0 failures.

- [ ] **Step 2: Build and lint**

```bash
cd /Users/dimeji/docs/Contractly && npm run build && npm run lint
```

Expected: both succeed, no errors.

- [ ] **Step 3: TypeScript check**

```bash
cd /Users/dimeji/docs/Contractly && npx tsc --noEmit
```

Expected: no type errors.

- [ ] **Step 4: Manual verify — create a contract**

```bash
npm run dev
```

1. Go to http://localhost:3000/contracts
2. Confirm the empty state shows ("No contracts yet.")
3. Click "+ New Contract"
4. Fill in required fields:
   - Title: "Vendor Agreement – Acme Supplies"
   - Category: Vendor / Supplier
   - Counterparty Name: Acme Supplies Ltd
   - Counterparty Role: Vendor
   - Effective Date: today
   - Renewal Type: Manual Renewal Required
5. Click "Create Contract"
6. Confirm you land on `/contracts/[id]` showing all the fields you entered
7. Go back to `/contracts` — confirm the contract appears in the list with a "Draft" badge

- [ ] **Step 5: Manual verify — workspace isolation**

In a private/incognito window, sign in as a second account created in Milestone 1. Go to `/contracts`. Confirm it shows the empty state — not the first account's contracts.

- [ ] **Step 6: Milestone commit**

```bash
git add -A
git commit -m "feat: Milestone 2 complete — contract repository CRUD"
```

---

## Self-Review

**Spec coverage (ROADMAP.md Milestone 2):**
- ✅ `Contract`, `Counterparty`, `StatusEvent` Prisma models — Task 1
- ✅ Migrations run — Task 1
- ✅ RLS on all workspace-scoped tables — Task 7
- ✅ `/contracts` list view with empty state — Task 4
- ✅ `/contracts/new` form: title, category, counterparty, effective date, end date/term, renewal type, notice period, value — Task 5
- ✅ `/contracts/[id]` detail view showing all fields — Task 6

**Verify criteria:**
- ✅ Can create contract via form, see in list, open detail page — Task 8 Steps 4
- ✅ Data scoped to logged-in user's workspace — Task 8 Step 5

**Out-of-scope check:**
- No status transitions (Milestone 3)
- No file upload (Milestone 6)
- No AI extraction (out of scope)
- Counterparty created inline per contract (no standalone counterparty management page — YAGNI for MVP-1)

**Known simplifications:**
- Counterparty always created fresh per contract — no dedup or "select existing counterparty" UI. Acceptable for MVP-1.
- `effective_date` stored as midnight UTC; displayed in Africa/Lagos timezone. WAT is UTC+1, so display is always correct.
- `contract_value` stored as kobo integer: `Math.round(parseFloat(str) * 100)`. Floats like "1.005" may round unexpectedly — acceptable for MVP-1 since NGN amounts are typically whole numbers.

**Placeholder scan:** No TBDs, TODOs, or "implement later" phrases found.

**Type consistency:**
- `ContractStatus`, `ContractCategory`, `RenewalType`, `CounterpartyRole` — defined as Prisma enums in Task 1, imported from `@prisma/client` in Tasks 3 and 6
- `getContractById` returns `Contract & { counterparty, owner, statusEvents }` — matched by detail page usage
- `createContract` uses `prisma.contract.create` with `counterparty.create` nested — matched by test assertion shape
- `contractValueKobo: Math.round(parseFloat(contractValueStr) * 100)` — kobo conversion consistent between action and display (`kobo / 100`)
