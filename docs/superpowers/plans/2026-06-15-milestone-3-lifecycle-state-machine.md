# Milestone 3 — Lifecycle State Machine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the contract lifecycle state machine, wire the contract detail page to real Prisma data, and add a status-change UI panel so users can transition contracts through DRAFT → PENDING_SIGNATURE → ACTIVE → INACTIVE → ARCHIVED.

**Architecture:** Pure state machine in `lib/lifecycle/state-machine.ts` (no DB calls, fully testable). A Server Action in `lib/lifecycle/actions.ts` applies transitions atomically (updates contract.status + inserts StatusEvent in one `$transaction`). The `/contracts/[id]` page is converted from a Client Component to a Server Component that fetches real Prisma data and passes it as serializable props to `ContractDetail`.

**Tech Stack:** Next.js 16 App Router, Prisma 6, Supabase Auth, Jest 30, React `useTransition` for non-blocking Server Action calls, `router.refresh()` for revalidation after status change.

---

## File Map

| File | Action | Purpose |
|------|--------|---------|
| `lib/lifecycle/state-machine.ts` | **Create** | Pure `canTransition` + `getValidTransitions` functions |
| `lib/lifecycle/__tests__/state-machine.test.ts` | **Create** | Unit tests — all valid and invalid transitions |
| `lib/lifecycle/actions.ts` | **Create** | `applyStatusTransition` Server Action |
| `lib/lifecycle/__tests__/actions.test.ts` | **Create** | Server Action unit tests with mocked Prisma + Supabase |
| `lib/contracts/queries.ts` | **Create** | `getContractById` — fetches contract with relations, serializes dates to strings |
| `app/(dashboard)/contracts/[id]/page.tsx` | **Replace** | Convert from `'use client'` + `useParams` to async Server Component |
| `components/contract-detail.tsx` | **Replace** | Accept `ContractDetailData` prop, remove mock lookup, wire real fields + StatusPanel |
| `components/contract-status-panel.tsx` | **Create** | Client Component — valid transition buttons + note textarea + `applyStatusTransition` call |

---

## Task 1: State Machine Pure Functions (TDD)

**Files:**
- Create: `lib/lifecycle/state-machine.ts`
- Create: `lib/lifecycle/__tests__/state-machine.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `lib/lifecycle/__tests__/state-machine.test.ts`:

```typescript
import { canTransition, getValidTransitions } from '../state-machine'
import type { ContractStatus } from '@prisma/client'

describe('canTransition — valid transitions', () => {
  it.each([
    ['DRAFT', 'PENDING_SIGNATURE'],
    ['DRAFT', 'ACTIVE'],
    ['DRAFT', 'ARCHIVED'],
    ['PENDING_SIGNATURE', 'ACTIVE'],
    ['PENDING_SIGNATURE', 'DRAFT'],
    ['PENDING_SIGNATURE', 'ARCHIVED'],
    ['ACTIVE', 'INACTIVE_TERMINATED'],
    ['ACTIVE', 'INACTIVE_EXPIRED'],
    ['ACTIVE', 'INACTIVE_SUPERSEDED'],
    ['ACTIVE', 'ARCHIVED'],
    ['INACTIVE_EXPIRED', 'ARCHIVED'],
    ['INACTIVE_TERMINATED', 'ARCHIVED'],
    ['INACTIVE_SUPERSEDED', 'ARCHIVED'],
  ] as [ContractStatus, ContractStatus][])('allows %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true)
  })
})

describe('canTransition — invalid transitions', () => {
  it.each([
    ['DRAFT', 'INACTIVE_TERMINATED'],
    ['DRAFT', 'INACTIVE_EXPIRED'],
    ['DRAFT', 'DRAFT'],
    ['PENDING_SIGNATURE', 'INACTIVE_TERMINATED'],
    ['PENDING_SIGNATURE', 'INACTIVE_EXPIRED'],
    ['ACTIVE', 'DRAFT'],
    ['ACTIVE', 'PENDING_SIGNATURE'],
    ['ACTIVE', 'ACTIVE'],
    ['ARCHIVED', 'DRAFT'],
    ['ARCHIVED', 'ACTIVE'],
    ['ARCHIVED', 'ARCHIVED'],
    ['INACTIVE_EXPIRED', 'ACTIVE'],
    ['INACTIVE_TERMINATED', 'ACTIVE'],
    ['INACTIVE_SUPERSEDED', 'DRAFT'],
  ] as [ContractStatus, ContractStatus][])('rejects %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false)
  })
})

describe('getValidTransitions', () => {
  it('returns ARCHIVED as terminal — no valid transitions', () => {
    expect(getValidTransitions('ARCHIVED')).toEqual([])
  })

  it('returns transitions for DRAFT', () => {
    expect(getValidTransitions('DRAFT')).toEqual(['PENDING_SIGNATURE', 'ACTIVE', 'ARCHIVED'])
  })

  it('returns transitions for PENDING_SIGNATURE', () => {
    expect(getValidTransitions('PENDING_SIGNATURE')).toEqual(['ACTIVE', 'DRAFT', 'ARCHIVED'])
  })

  it('returns transitions for ACTIVE', () => {
    expect(getValidTransitions('ACTIVE')).toEqual([
      'INACTIVE_TERMINATED',
      'INACTIVE_EXPIRED',
      'INACTIVE_SUPERSEDED',
      'ARCHIVED',
    ])
  })

  it('returns transitions for INACTIVE_EXPIRED', () => {
    expect(getValidTransitions('INACTIVE_EXPIRED')).toEqual(['ARCHIVED'])
  })

  it('returns transitions for INACTIVE_TERMINATED', () => {
    expect(getValidTransitions('INACTIVE_TERMINATED')).toEqual(['ARCHIVED'])
  })

  it('returns transitions for INACTIVE_SUPERSEDED', () => {
    expect(getValidTransitions('INACTIVE_SUPERSEDED')).toEqual(['ARCHIVED'])
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- lib/lifecycle/__tests__/state-machine.test.ts
```

Expected: FAIL — "Cannot find module '../state-machine'"

- [ ] **Step 3: Implement `lib/lifecycle/state-machine.ts`**

```typescript
import type { ContractStatus } from '@prisma/client'

const VALID_TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  DRAFT:                ['PENDING_SIGNATURE', 'ACTIVE', 'ARCHIVED'],
  PENDING_SIGNATURE:    ['ACTIVE', 'DRAFT', 'ARCHIVED'],
  ACTIVE:               ['INACTIVE_TERMINATED', 'INACTIVE_EXPIRED', 'INACTIVE_SUPERSEDED', 'ARCHIVED'],
  INACTIVE_EXPIRED:     ['ARCHIVED'],
  INACTIVE_TERMINATED:  ['ARCHIVED'],
  INACTIVE_SUPERSEDED:  ['ARCHIVED'],
  ARCHIVED:             [],
}

export function canTransition(from: ContractStatus, to: ContractStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to)
}

export function getValidTransitions(from: ContractStatus): ContractStatus[] {
  return VALID_TRANSITIONS[from]
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- lib/lifecycle/__tests__/state-machine.test.ts
```

Expected: PASS — 30 tests passing

- [ ] **Step 5: Commit**

```bash
git add lib/lifecycle/state-machine.ts lib/lifecycle/__tests__/state-machine.test.ts
git commit -m "feat: lifecycle state machine with valid transition map"
```

---

## Task 2: Lifecycle Server Action + Tests (TDD)

**Files:**
- Create: `lib/lifecycle/__tests__/actions.test.ts`
- Create: `lib/lifecycle/actions.ts`

- [ ] **Step 1: Write the failing tests**

Create `lib/lifecycle/__tests__/actions.test.ts`:

```typescript
import { applyStatusTransition } from '../actions'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import type { ContractStatus } from '@prisma/client'

jest.mock('@/lib/auth/session')
jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    contract: { findFirst: jest.fn(), update: jest.fn() },
    statusEvent: { create: jest.fn() },
    $transaction: jest.fn(),
  },
}))

const mockAuth = { getUser: jest.fn() }

beforeEach(() => {
  jest.mocked(createSupabaseServerClient).mockResolvedValue(
    { auth: mockAuth } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>
  )
  jest.mocked(prisma.$transaction).mockImplementation(async (ops: unknown) => {
    if (Array.isArray(ops)) return Promise.all(ops)
    return (ops as (tx: unknown) => Promise<unknown>)({})
  })
})

const mockMember = { id: 'wm-1', workspaceId: 'ws-1', userId: 'uid-1', role: 'member', createdAt: new Date() }
const mockContract = { id: 'ct-1', status: 'DRAFT' as ContractStatus }

describe('applyStatusTransition', () => {
  it('returns error when not authenticated', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null } })
    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toEqual({ error: 'Not authenticated.' })
  })

  it('returns error when workspace not found', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(null)
    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toEqual({ error: 'Workspace not found.' })
  })

  it('returns error when contract not found', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(null)
    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toEqual({ error: 'Contract not found.' })
  })

  it('returns error when transition is invalid', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue({ id: 'ct-1', status: 'ARCHIVED' as ContractStatus })
    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toEqual({ error: 'Cannot transition from ARCHIVED to ACTIVE.' })
  })

  it('updates contract status and creates StatusEvent on success', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract)
    jest.mocked(prisma.contract.update).mockResolvedValue({ ...mockContract, status: 'ACTIVE' as ContractStatus } as never)
    jest.mocked(prisma.statusEvent.create).mockResolvedValue({} as never)

    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toBeNull()
    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(prisma.contract.update).toHaveBeenCalledWith({
      where: { id: 'ct-1' },
      data: { status: 'ACTIVE' },
    })
    expect(prisma.statusEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        contractId: 'ct-1',
        fromStatus: 'DRAFT',
        toStatus: 'ACTIVE',
        triggeredBy: 'user',
        triggeredByUserId: 'uid-1',
        note: null,
      }),
    })
  })

  it('passes note to StatusEvent for INACTIVE_TERMINATED', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue({ id: 'ct-1', status: 'ACTIVE' as ContractStatus })
    jest.mocked(prisma.contract.update).mockResolvedValue({} as never)
    jest.mocked(prisma.statusEvent.create).mockResolvedValue({} as never)

    await applyStatusTransition('ct-1', 'INACTIVE_TERMINATED', 'Vendor failed to deliver')
    expect(prisma.statusEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        toStatus: 'INACTIVE_TERMINATED',
        note: 'Vendor failed to deliver',
      }),
    })
  })

  it('returns error when Prisma throws', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract)
    jest.mocked(prisma.$transaction).mockRejectedValue(new Error('DB error'))

    const result = await applyStatusTransition('ct-1', 'ACTIVE')
    expect(result).toEqual({ error: 'Failed to update contract status. Please try again.' })
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- lib/lifecycle/__tests__/actions.test.ts
```

Expected: FAIL — "Cannot find module '../actions'"

- [ ] **Step 3: Implement `lib/lifecycle/actions.ts`**

```typescript
'use server'

import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { canTransition } from '@/lib/lifecycle/state-machine'
import type { ContractStatus } from '@prisma/client'

type TransitionState = { error: string } | null

export async function applyStatusTransition(
  contractId: string,
  toStatus: ContractStatus,
  note?: string
): Promise<TransitionState> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  })
  if (!member) return { error: 'Workspace not found.' }

  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId: member.workspaceId },
    select: { id: true, status: true },
  })
  if (!contract) return { error: 'Contract not found.' }

  if (!canTransition(contract.status, toStatus)) {
    return { error: `Cannot transition from ${contract.status} to ${toStatus}.` }
  }

  try {
    await prisma.$transaction([
      prisma.contract.update({
        where: { id: contractId },
        data: { status: toStatus },
      }),
      prisma.statusEvent.create({
        data: {
          contractId,
          fromStatus: contract.status,
          toStatus,
          triggeredBy: 'user',
          triggeredByUserId: user.id,
          note: note ?? null,
        },
      }),
    ])
    return null
  } catch {
    return { error: 'Failed to update contract status. Please try again.' }
  }
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- lib/lifecycle/__tests__/actions.test.ts
```

Expected: PASS — 7 tests passing

- [ ] **Step 5: Commit**

```bash
git add lib/lifecycle/actions.ts lib/lifecycle/__tests__/actions.test.ts
git commit -m "feat: applyStatusTransition server action with atomic Prisma transaction"
```

---

## Task 3: Contract Detail Query + Page Refactor

**Files:**
- Create: `lib/contracts/queries.ts`
- Modify: `app/(dashboard)/contracts/[id]/page.tsx`

**Why a `ContractDetailData` type with string dates:** Server Components cannot pass `Date` objects as props to Client Components (not serializable). All dates are converted to ISO strings at the server boundary.

- [ ] **Step 1: Create `lib/contracts/queries.ts`**

```typescript
import { prisma } from '@/lib/db/client'
import type { ContractStatus, ContractCategory, RenewalType, CounterpartyRole } from '@prisma/client'

export type ContractDetailData = {
  id: string
  title: string
  status: ContractStatus
  category: ContractCategory
  renewalType: RenewalType
  effectiveDate: string
  endDate: string | null
  termLengthMonths: number | null
  noticePeriodDays: number
  contractValueKobo: number | null
  fileUrl: string | null
  counterparty: {
    id: string
    name: string
    role: CounterpartyRole
    contactInfo: string | null
  }
  ownerUserId: string
  statusEvents: Array<{
    id: string
    fromStatus: ContractStatus | null
    toStatus: ContractStatus
    triggeredBy: string
    triggeredByUserId: string | null
    note: string | null
    createdAt: string
  }>
}

export async function getContractById(
  contractId: string,
  workspaceId: string
): Promise<ContractDetailData | null> {
  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId },
    include: {
      counterparty: true,
      owner: true,
      statusEvents: { orderBy: { createdAt: 'asc' } },
    },
  })
  if (!contract) return null

  return {
    id: contract.id,
    title: contract.title,
    status: contract.status,
    category: contract.category,
    renewalType: contract.renewalType,
    effectiveDate: contract.effectiveDate.toISOString(),
    endDate: contract.endDate?.toISOString() ?? null,
    termLengthMonths: contract.termLengthMonths,
    noticePeriodDays: contract.noticePeriodDays,
    contractValueKobo: contract.contractValueKobo,
    fileUrl: contract.fileUrl,
    counterparty: {
      id: contract.counterparty.id,
      name: contract.counterparty.name,
      role: contract.counterparty.role,
      contactInfo: contract.counterparty.contactInfo,
    },
    ownerUserId: contract.owner.userId,
    statusEvents: contract.statusEvents.map(e => ({
      id: e.id,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      triggeredBy: e.triggeredBy,
      triggeredByUserId: e.triggeredByUserId,
      note: e.note,
      createdAt: e.createdAt.toISOString(),
    })),
  }
}
```

- [ ] **Step 2: Replace `app/(dashboard)/contracts/[id]/page.tsx`**

```typescript
import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractById } from '@/lib/contracts/queries'
import { ContractDetail } from '@/components/contract-detail'

export default async function ContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  })
  if (!member) notFound()

  const contract = await getContractById(id, member.workspaceId)
  if (!contract) notFound()

  return <ContractDetail contract={contract} />
}
```

- [ ] **Step 3: Run build check**

```bash
npm run build 2>&1 | head -40
```

Expected: Build errors about `ContractDetail` receiving wrong props — this is expected; we fix it in Task 4.

- [ ] **Step 4: Commit**

```bash
git add lib/contracts/queries.ts app/(dashboard)/contracts/[id]/page.tsx
git commit -m "feat: getContractById query + convert detail page to server component"
```

---

## Task 4: Refactor ContractDetail to Real Data

**Files:**
- Modify: `components/contract-detail.tsx`

This component currently looks up `mockContracts.find(c => c.id === contractId)`. We replace that lookup with real `ContractDetailData` passed as a prop. The component stays a Client Component (tabs state + `useRouter`). StatusEvents replace `mockAuditTrail` in the timeline tab.

**Prisma → display mappings needed:**
- `status` (SCREAMING_SNAKE_CASE) → StatusBadge via `prismaStatusToMock` helper (maps INACTIVE_EXPIRED → `expired`, INACTIVE_TERMINATED → `terminated`, INACTIVE_SUPERSEDED → `archived`)
- `contractValueKobo` → kobo/100 = NGN, formatted with `₦`
- `effectiveDate` ISO string → `YYYY-MM-DD` slice
- `renewalType` enum → label via lookup
- `statusEvents` → timeline (replaces `mockAuditTrail`)

- [ ] **Step 1: Replace `components/contract-detail.tsx` entirely**

```typescript
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Download, RefreshCw, XCircle, Share, ExternalLink, Calendar, User,
  Tag, Clock, DollarSign, AlertTriangle, CheckCircle, FileText, MessageSquare,
  Shield, GitBranch, ChevronRight, Plus, ArrowRight
} from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import { ContractStatusPanel } from '@/components/contract-status-panel';
import type { ContractDetailData } from '@/lib/contracts/queries';
import type { ContractStatus as MockContractStatus } from '@/lib/mock-data';

interface ContractDetailProps {
  contract: ContractDetailData;
}

type TabId = 'overview' | 'document' | 'timeline' | 'obligations' | 'signatures';

const tabs: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'document', label: 'Document' },
  { id: 'timeline', label: 'Status History' },
  { id: 'obligations', label: 'Obligations' },
  { id: 'signatures', label: 'Signatures & Audit' },
];

const renewalTypeLabels: Record<string, string> = {
  MANUAL: 'Manual renewal',
  AUTO_EVERGREEN: 'Auto-renews',
  FIXED_TERM: 'Fixed term',
  ONE_TIME: 'One-time',
};

const categoryLabels: Record<string, string> = {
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
};

const prismaStatusLabels: Record<string, string> = {
  DRAFT: 'Draft',
  PENDING_SIGNATURE: 'Pending Signature',
  ACTIVE: 'Active',
  INACTIVE_EXPIRED: 'Expired',
  INACTIVE_TERMINATED: 'Terminated',
  INACTIVE_SUPERSEDED: 'Superseded',
  ARCHIVED: 'Archived',
};

function toMockStatus(status: string): MockContractStatus {
  const map: Record<string, MockContractStatus> = {
    DRAFT: 'draft',
    PENDING_SIGNATURE: 'pending_signature',
    ACTIVE: 'active',
    INACTIVE_EXPIRED: 'expired',
    INACTIVE_TERMINATED: 'terminated',
    INACTIVE_SUPERSEDED: 'archived',
    ARCHIVED: 'archived',
  };
  return map[status] ?? 'draft';
}

function formatKobo(kobo: number | null): string {
  if (kobo === null) return '—';
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0 }).format(kobo / 100);
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Open-ended';
  return new Date(iso).toLocaleDateString('en-NG', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function ContractDetail({ contract }: ContractDetailProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>('overview');

  return (
    <div className="flex h-full">
      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-auto">
        {/* Back + breadcrumb */}
        <div className="px-6 py-4 bg-white border-b border-gray-200 flex items-center gap-2">
          <button
            onClick={() => router.push('/contracts')}
            className="flex items-center gap-1.5 text-gray-500 hover:text-gray-700 transition-colors"
            style={{ fontSize: '13px' }}
          >
            <ArrowLeft className="w-4 h-4" />
            Contracts
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-gray-300" />
          <span className="text-gray-700 truncate" style={{ fontSize: '13px' }}>{contract.title}</span>
        </div>

        {/* Contract header */}
        <div className="px-6 py-5 bg-white border-b border-gray-200">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-2">
                <StatusBadge status={toMockStatus(contract.status)} />
                <span className="text-gray-400" style={{ fontSize: '12px' }}>{categoryLabels[contract.category] ?? contract.category}</span>
              </div>
              <h2 className="text-gray-900 mb-3" style={{ fontSize: '22px', fontWeight: 700, letterSpacing: '-0.3px' }}>{contract.title}</h2>

              <div className="flex items-center gap-5 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>{contract.counterparty.name}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>
                    {formatDate(contract.effectiveDate)} → {formatDate(contract.endDate)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>{formatKobo(contract.contractValueKobo)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>
                    {renewalTypeLabels[contract.renewalType] ?? contract.renewalType}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>
                    {contract.noticePeriodDays > 0 ? `${contract.noticePeriodDays}-day notice period` : 'No notice period'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white border-b border-gray-200 px-6 flex items-center gap-0">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3.5 border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
              style={{ fontSize: '13.5px', fontWeight: activeTab === tab.id ? 600 : 400 }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex-1 p-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h4 className="text-gray-900 mb-4" style={{ fontSize: '14px', fontWeight: 600 }}>Key Terms</h4>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { label: 'Contract Value', value: formatKobo(contract.contractValueKobo) },
                    { label: 'Effective Date', value: formatDate(contract.effectiveDate) },
                    { label: 'End Date', value: formatDate(contract.endDate) },
                    { label: 'Term Length', value: contract.termLengthMonths ? `${contract.termLengthMonths} months` : '—' },
                    { label: 'Notice Period', value: contract.noticePeriodDays > 0 ? `${contract.noticePeriodDays} days` : 'N/A' },
                    { label: 'Renewal Type', value: renewalTypeLabels[contract.renewalType] ?? contract.renewalType },
                    { label: 'Category', value: categoryLabels[contract.category] ?? contract.category },
                    { label: 'Counterparty', value: contract.counterparty.name },
                    { label: 'Counterparty Role', value: contract.counterparty.role },
                  ].map(item => (
                    <div key={item.label} className="flex flex-col gap-0.5">
                      <span className="text-gray-400" style={{ fontSize: '11.5px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{item.label}</span>
                      <span className="text-gray-800" style={{ fontSize: '13.5px', fontWeight: 500 }}>{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'document' && (
            <div className="bg-white rounded-xl border border-gray-200 h-96 flex flex-col items-center justify-center gap-3">
              <div className="w-16 h-16 rounded-xl bg-indigo-50 flex items-center justify-center">
                <FileText className="w-8 h-8 text-indigo-400" />
              </div>
              <p className="text-gray-700" style={{ fontSize: '14px', fontWeight: 600 }}>Contract Document</p>
              {contract.fileUrl ? (
                <a href={contract.fileUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
                  style={{ fontSize: '13px' }}>
                  <Download className="w-4 h-4" />
                  Download
                </a>
              ) : (
                <p className="text-gray-400" style={{ fontSize: '13px' }}>No file attached yet</p>
              )}
            </div>
          )}

          {activeTab === 'timeline' && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h4 className="text-gray-900 mb-5" style={{ fontSize: '14px', fontWeight: 600 }}>Status History</h4>
              {contract.statusEvents.length === 0 ? (
                <p className="text-gray-400" style={{ fontSize: '13px' }}>No status events recorded.</p>
              ) : (
                <div className="relative">
                  <div className="absolute left-3.5 top-0 bottom-0 w-px bg-gray-100" />
                  <div className="space-y-4">
                    {contract.statusEvents.map(event => (
                      <div key={event.id} className="flex items-start gap-4 pl-1">
                        <div className="w-7 h-7 rounded-full bg-indigo-50 flex items-center justify-center flex-shrink-0 z-10">
                          <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
                        </div>
                        <div className="flex-1 pb-3">
                          <div className="flex items-center gap-2">
                            <span className="text-gray-800" style={{ fontSize: '13px', fontWeight: 500 }}>
                              {event.fromStatus
                                ? `${prismaStatusLabels[event.fromStatus] ?? event.fromStatus} → ${prismaStatusLabels[event.toStatus] ?? event.toStatus}`
                                : `Created as ${prismaStatusLabels[event.toStatus] ?? event.toStatus}`}
                            </span>
                          </div>
                          {event.note && (
                            <p className="text-gray-500 mt-0.5" style={{ fontSize: '12px' }}>{event.note}</p>
                          )}
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-gray-400" style={{ fontSize: '12px' }}>
                              {event.triggeredBy === 'system' ? 'System' : 'User'}
                            </span>
                            <span className="text-gray-200">·</span>
                            <span className="text-gray-400" style={{ fontSize: '12px' }}>
                              {formatDate(event.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'obligations' && (
            <div className="bg-white rounded-xl border border-gray-200 p-8 flex flex-col items-center justify-center gap-2">
              <p className="text-gray-500" style={{ fontSize: '13.5px' }}>Obligations tracking coming in a later milestone.</p>
            </div>
          )}

          {activeTab === 'signatures' && (
            <div className="bg-white rounded-xl border border-gray-200 p-8 flex flex-col items-center justify-center gap-2">
              <p className="text-gray-500" style={{ fontSize: '13.5px' }}>E-signature integration coming in a later milestone.</p>
            </div>
          )}
        </div>
      </div>

      {/* Sidebar actions */}
      <div className="w-64 flex-shrink-0 border-l border-gray-200 bg-gray-50/50 p-4 space-y-3">
        <p className="text-gray-500" style={{ fontSize: '11.5px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Contract Info</p>
        {[
          { label: 'Status', value: prismaStatusLabels[contract.status] ?? contract.status },
          { label: 'Value', value: formatKobo(contract.contractValueKobo) },
          { label: 'Renewal', value: renewalTypeLabels[contract.renewalType] ?? contract.renewalType },
          { label: 'Notice Period', value: `${contract.noticePeriodDays}d` },
        ].map(item => (
          <div key={item.label} className="flex items-center justify-between">
            <span className="text-gray-400" style={{ fontSize: '12px' }}>{item.label}</span>
            <span className="text-gray-700" style={{ fontSize: '12px', fontWeight: 500 }}>{item.value}</span>
          </div>
        ))}

        <ContractStatusPanel
          contractId={contract.id}
          currentStatus={contract.status}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Run build + lint to catch type errors**

```bash
npm run build 2>&1 | head -60
npm run lint 2>&1 | head -40
```

Expected: Errors about `ContractStatusPanel` not found (not created yet). Fix in next task.

- [ ] **Step 3: Commit (after Task 5 resolves build errors)**

Hold this commit until Task 5 is complete.

---

## Task 5: Status Change UI Panel

**Files:**
- Create: `components/contract-status-panel.tsx`

This Client Component renders in the contract detail sidebar. It shows valid transition buttons for the current status. Termination requires a note before confirming. Calls `applyStatusTransition` and refreshes the page on success.

- [ ] **Step 1: Create `components/contract-status-panel.tsx`**

```typescript
'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { applyStatusTransition } from '@/lib/lifecycle/actions'
import { getValidTransitions } from '@/lib/lifecycle/state-machine'
import type { ContractStatus } from '@prisma/client'

const statusLabels: Record<ContractStatus, string> = {
  DRAFT: 'Draft',
  PENDING_SIGNATURE: 'Pending Signature',
  ACTIVE: 'Active',
  INACTIVE_TERMINATED: 'Terminated',
  INACTIVE_EXPIRED: 'Expired',
  INACTIVE_SUPERSEDED: 'Superseded',
  ARCHIVED: 'Archived',
}

interface ContractStatusPanelProps {
  contractId: string
  currentStatus: ContractStatus
}

export function ContractStatusPanel({ contractId, currentStatus }: ContractStatusPanelProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [pendingTermination, setPendingTermination] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const validTransitions = getValidTransitions(currentStatus)
  if (validTransitions.length === 0) return null

  const handleTransition = (toStatus: ContractStatus, transitionNote?: string) => {
    setError(null)
    startTransition(async () => {
      const result = await applyStatusTransition(contractId, toStatus, transitionNote)
      if (result?.error) {
        setError(result.error)
      } else {
        setPendingTermination(false)
        setNote('')
        router.refresh()
      }
    })
  }

  return (
    <div className="border-t border-gray-200 pt-3 space-y-2">
      <p className="text-gray-500" style={{ fontSize: '11.5px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Change Status
      </p>

      {!pendingTermination && validTransitions.map(toStatus => (
        <button
          key={toStatus}
          onClick={() => {
            if (toStatus === 'INACTIVE_TERMINATED') {
              setPendingTermination(true)
            } else {
              handleTransition(toStatus)
            }
          }}
          disabled={isPending}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 transition-colors text-left disabled:opacity-50"
          style={{ fontSize: '13px', fontWeight: 500 }}
        >
          → {statusLabels[toStatus]}
        </button>
      ))}

      {pendingTermination && (
        <div className="space-y-2">
          <p className="text-gray-600" style={{ fontSize: '12px' }}>Reason for termination:</p>
          <textarea
            placeholder="Required — describe why this contract is being terminated"
            value={note}
            onChange={e => setNote(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-700 resize-none focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-300"
            style={{ fontSize: '12.5px' }}
          />
          <div className="flex gap-2">
            <button
              onClick={() => { setPendingTermination(false); setNote('') }}
              className="flex-1 px-3 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
              style={{ fontSize: '12.5px' }}
            >
              Cancel
            </button>
            <button
              onClick={() => note.trim() && handleTransition('INACTIVE_TERMINATED', note.trim())}
              disabled={isPending || !note.trim()}
              className="flex-1 px-3 py-2 rounded-lg text-white bg-red-600 hover:bg-red-700 transition-colors disabled:opacity-50"
              style={{ fontSize: '12.5px', fontWeight: 500 }}
            >
              {isPending ? 'Applying…' : 'Confirm'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="text-red-600" style={{ fontSize: '11.5px' }}>{error}</p>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Run build + lint + tests**

```bash
npm run build 2>&1 | head -60
npm run lint 2>&1 | head -30
npm test 2>&1 | tail -20
```

Expected: Build passes. All tests pass (should be 17+ existing + 13 state-machine + 7 actions = 37+ total).

- [ ] **Step 3: Commit all Task 4 + Task 5 files together**

```bash
git add \
  components/contract-detail.tsx \
  components/contract-status-panel.tsx \
  lib/contracts/queries.ts \
  app/\(dashboard\)/contracts/\[id\]/page.tsx
git commit -m "feat: wire contract detail to real Prisma data with lifecycle status panel"
```

---

## Task 6: Manual Verification

- [ ] **Step 1: Start dev server**

```bash
npm run dev
```

- [ ] **Step 2: Verify contract detail shows real data**

1. Log in, go to `/contracts`
2. Click a contract created via the form
3. Confirm: title, counterparty name, dates, value all match what you entered
4. Confirm: Status History tab shows the DRAFT creation event

- [ ] **Step 3: Verify status transitions**

1. On a DRAFT contract, the sidebar should show "→ Pending Signature", "→ Active", "→ Archived"
2. Click "→ Active" — page should refresh with status "Active"
3. The Status History tab should now show "Draft → Active"
4. Click "→ Terminated" — textarea should appear; enter a reason; click Confirm
5. Status becomes "Terminated"; timeline shows the note
6. On a Terminated contract, only "→ Archived" should appear
7. After archiving, no change-status buttons should appear (terminal state)

- [ ] **Step 4: Verify invalid transitions are blocked**

Open browser console. Manually call `applyStatusTransition` with an invalid transition (e.g., ARCHIVED → ACTIVE) by adding a temporary button or via the browser's JS console — confirm the error message appears.

- [ ] **Step 5: Run full test suite**

```bash
npm test
```

Expected: All tests pass. Count should be ≥ 37 (17 existing + 13 state-machine + 7 actions).

- [ ] **Step 6: Run build + tsc + lint clean check**

```bash
npm run build && npm run lint && npx tsc --noEmit
```

Expected: All pass with no errors.

- [ ] **Step 7: Final commit**

```bash
git commit --allow-empty -m "chore: milestone 3 verified — lifecycle state machine complete"
```

Or if there are any cleanup fixes, stage and commit those first.

---

## Self-Review Checklist

**Spec coverage:**
- ✅ `lib/lifecycle/state-machine.ts` — valid transitions per ROADMAP Section Milestone 3
- ✅ `StatusEvent` written on every transition — via `prisma.$transaction` in `lib/lifecycle/actions.ts`
- ✅ Status-change UI on contract detail — `ContractStatusPanel` in sidebar
- ✅ Tests in `lib/lifecycle/__tests__/` — both state-machine.test.ts and actions.test.ts
- ✅ Invalid transitions rejected — `canTransition` + error returned from Server Action
- ✅ StatusEvent history visible — "Status History" tab in `ContractDetail`

**Known gaps (non-blocking for Milestone 3):**
- `ContractRepository` (`/contracts` list) still shows mock data — to be replaced in a future milestone
- `INACTIVE_EXPIRED` transition is listed as available to users, but in production it should be triggered by a system cron (Milestone 5). For now, it's user-triggerable which is acceptable for testing.
- The `obligations` and `signatures` tabs show placeholder text — content from future milestones
