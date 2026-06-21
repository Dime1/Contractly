# Milestone 4 — Dashboard & "Needs Attention" Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the dashboard's mock data with real Prisma queries, driven by a pure `getReminderInfo` function that computes expiry urgency from contract lifecycle fields.

**Architecture:** A pure function (`lib/lifecycle/reminders.ts`) computes reminder thresholds from a contract and a date — no DB calls, fully testable. A query function (`lib/contracts/dashboard-queries.ts`) calls Prisma and applies that pure function to build `DashboardData`. The dashboard page becomes a Server Component that fetches `DashboardData` and passes it to the existing `Dashboard` client component via a thin `DashboardClient` wrapper.

**Tech Stack:** Next.js App Router, Prisma 6, TypeScript strict mode, Jest 30.

---

## File Map

| File | Action | Purpose |
|---|---|---|
| `lib/lifecycle/reminders.ts` | **Create** | Pure function: contract + today → ReminderInfo |
| `lib/lifecycle/__tests__/reminders.test.ts` | **Create** | Tests for reminders.ts |
| `lib/contracts/dashboard-queries.ts` | **Create** | Prisma query that builds DashboardData |
| `app/(dashboard)/dashboard/client.tsx` | **Create** | Thin 'use client' wrapper that holds useRouter |
| `app/(dashboard)/dashboard/page.tsx` | **Modify** | Convert to Server Component; fetch DashboardData |
| `components/dashboard.tsx` | **Modify** | Accept `data: DashboardData` prop; remove mock imports |

---

## Task 1: `lib/lifecycle/reminders.ts` — pure function (TDD)

**Files:**
- Create: `lib/lifecycle/reminders.ts`
- Create: `lib/lifecycle/__tests__/reminders.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `lib/lifecycle/__tests__/reminders.test.ts`:

```ts
import { getReminderInfo } from '../reminders'
import type { ContractForReminder } from '../reminders'

const MS_PER_DAY = 1000 * 60 * 60 * 24

function daysFromNow(days: number, base: Date): Date {
  return new Date(base.getTime() + days * MS_PER_DAY)
}

const TODAY = new Date('2026-06-16T12:00:00.000Z')

const base: ContractForReminder = {
  status: 'ACTIVE',
  endDate: daysFromNow(60, TODAY).toISOString(),
  noticePeriodDays: 30,
}

describe('getReminderInfo — null cases', () => {
  it('returns null for non-ACTIVE status', () => {
    expect(getReminderInfo({ ...base, status: 'DRAFT' }, TODAY)).toBeNull()
    expect(getReminderInfo({ ...base, status: 'PENDING_SIGNATURE' }, TODAY)).toBeNull()
    expect(getReminderInfo({ ...base, status: 'INACTIVE_TERMINATED' }, TODAY)).toBeNull()
    expect(getReminderInfo({ ...base, status: 'ARCHIVED' }, TODAY)).toBeNull()
  })

  it('returns null when endDate is null', () => {
    expect(getReminderInfo({ ...base, endDate: null }, TODAY)).toBeNull()
  })
})

describe('getReminderInfo — daysUntilExpiry', () => {
  it('computes correct days until expiry', () => {
    const result = getReminderInfo({ ...base, endDate: daysFromNow(45, TODAY).toISOString() }, TODAY)
    expect(result?.daysUntilExpiry).toBe(45)
  })

  it('returns negative days when already expired', () => {
    const result = getReminderInfo({ ...base, endDate: daysFromNow(-5, TODAY).toISOString() }, TODAY)
    expect(result?.daysUntilExpiry).toBe(-5)
  })
})

describe('getReminderInfo — lastDayToAct', () => {
  it('computes lastDayToAct as endDate minus noticePeriodDays', () => {
    const endDate = daysFromNow(60, TODAY)
    const result = getReminderInfo({ ...base, endDate: endDate.toISOString(), noticePeriodDays: 30 }, TODAY)
    const expected = new Date(endDate.getTime() - 30 * MS_PER_DAY)
    expect(result?.lastDayToAct.toDateString()).toBe(expected.toDateString())
  })

  it('when noticePeriodDays is 0, lastDayToAct equals endDate', () => {
    const endDate = daysFromNow(60, TODAY)
    const result = getReminderInfo({ ...base, endDate: endDate.toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(result?.lastDayToAct.toDateString()).toBe(endDate.toDateString())
    expect(result?.daysUntilLastDayToAct).toBe(result?.daysUntilExpiry)
  })
})

describe('getReminderInfo — threshold boundaries', () => {
  it('exactly 60 days: isWithin60Days=true, urgency=yellow', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(60, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin60Days).toBe(true)
    expect(r?.urgency).toBe('yellow')
  })

  it('61 days: isWithin60Days=false, urgency=null', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(61, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin60Days).toBe(false)
    expect(r?.urgency).toBeNull()
  })

  it('exactly 30 days: isWithin30Days=true, urgency=amber', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(30, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin30Days).toBe(true)
    expect(r?.urgency).toBe('amber')
  })

  it('31 days: isWithin30Days=false, urgency=yellow', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(31, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin30Days).toBe(false)
    expect(r?.urgency).toBe('yellow')
  })

  it('exactly 7 days: isWithin7Days=true, urgency=red', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(7, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin7Days).toBe(true)
    expect(r?.urgency).toBe('red')
  })

  it('8 days: isWithin7Days=false, urgency=amber', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(8, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin7Days).toBe(false)
    expect(r?.urgency).toBe('amber')
  })
})

describe('getReminderInfo — notice period deadline', () => {
  it('notice period deadline within 7 days triggers noticePeriodDueSoon=true and urgency=red', () => {
    // endDate = 60 days out, noticePeriod = 55 days → lastDayToAct = 5 days out
    const r = getReminderInfo({ ...base, endDate: daysFromNow(60, TODAY).toISOString(), noticePeriodDays: 55 }, TODAY)
    expect(r?.daysUntilLastDayToAct).toBe(5)
    expect(r?.noticePeriodDueSoon).toBe(true)
    expect(r?.urgency).toBe('red')
  })

  it('notice period deadline exactly 7 days out: noticePeriodDueSoon=true', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(60, TODAY).toISOString(), noticePeriodDays: 53 }, TODAY)
    expect(r?.daysUntilLastDayToAct).toBe(7)
    expect(r?.noticePeriodDueSoon).toBe(true)
    expect(r?.urgency).toBe('red')
  })

  it('notice period deadline 8 days out: noticePeriodDueSoon=false', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(60, TODAY).toISOString(), noticePeriodDays: 52 }, TODAY)
    expect(r?.daysUntilLastDayToAct).toBe(8)
    expect(r?.noticePeriodDueSoon).toBe(false)
  })
})
```

- [ ] **Step 2: Run to verify tests fail**

```bash
npx jest lib/lifecycle/__tests__/reminders.test.ts --no-coverage
```

Expected: all fail with "Cannot find module '../reminders'"

- [ ] **Step 3: Implement `lib/lifecycle/reminders.ts`**

```ts
import type { ContractStatus } from '@prisma/client'

export type ContractForReminder = {
  status: ContractStatus
  endDate: string | null
  noticePeriodDays: number
}

export type ReminderInfo = {
  daysUntilExpiry: number
  lastDayToAct: Date
  daysUntilLastDayToAct: number
  isWithin60Days: boolean
  isWithin30Days: boolean
  isWithin7Days: boolean
  noticePeriodDueSoon: boolean
  urgency: 'red' | 'amber' | 'yellow' | null
}

const MS_PER_DAY = 1000 * 60 * 60 * 24

export function getReminderInfo(
  contract: ContractForReminder,
  today: Date
): ReminderInfo | null {
  if (contract.status !== 'ACTIVE' || !contract.endDate) return null

  const endDate = new Date(contract.endDate)
  const daysUntilExpiry = Math.ceil((endDate.getTime() - today.getTime()) / MS_PER_DAY)

  const lastDayToAct = new Date(endDate.getTime() - contract.noticePeriodDays * MS_PER_DAY)
  const daysUntilLastDayToAct = Math.ceil((lastDayToAct.getTime() - today.getTime()) / MS_PER_DAY)

  const isWithin7Days = daysUntilExpiry <= 7
  const isWithin30Days = daysUntilExpiry <= 30
  const isWithin60Days = daysUntilExpiry <= 60
  const noticePeriodDueSoon = daysUntilLastDayToAct <= 7

  let urgency: 'red' | 'amber' | 'yellow' | null = null
  if (isWithin7Days || noticePeriodDueSoon) {
    urgency = 'red'
  } else if (isWithin30Days) {
    urgency = 'amber'
  } else if (isWithin60Days) {
    urgency = 'yellow'
  }

  return {
    daysUntilExpiry,
    lastDayToAct,
    daysUntilLastDayToAct,
    isWithin60Days,
    isWithin30Days,
    isWithin7Days,
    noticePeriodDueSoon,
    urgency,
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx jest lib/lifecycle/__tests__/reminders.test.ts --no-coverage
```

Expected: all pass.

- [ ] **Step 5: Run full suite to check for regressions**

```bash
npm run test
```

Expected: all 59 existing tests still pass, plus new reminders tests.

- [ ] **Step 6: Commit**

```bash
git add lib/lifecycle/reminders.ts lib/lifecycle/__tests__/reminders.test.ts
git commit -m "feat: add getReminderInfo pure function with threshold tests"
```

---

## Task 2: `lib/contracts/dashboard-queries.ts` — Prisma query

**Files:**
- Create: `lib/contracts/dashboard-queries.ts`

No unit tests for this file — it's a thin DB adapter. The integration is verified by the dashboard rendering real data in the manual verify step.

- [ ] **Step 1: Create `lib/contracts/dashboard-queries.ts`**

```ts
import { prisma } from '@/lib/db/client'
import { getReminderInfo } from '@/lib/lifecycle/reminders'
import type { ContractStatus } from '@prisma/client'

type DisplayStatus =
  | 'draft' | 'pending_signature' | 'active'
  | 'expiring_soon' | 'expired' | 'terminated'
  | 'superseded' | 'archived'

export type ActionItem = {
  id: string
  contractId: string
  contractName: string
  counterparty: string
  urgency: 'red' | 'amber' | 'blue'
  urgencyLabel: string
  urgencyText: string
  dueText: string
  actionType: 'notice_period' | 'expiring' | 'pending_signature'
  status: DisplayStatus
}

export type RecentContract = {
  id: string
  title: string
  counterpartyName: string
  status: DisplayStatus
  endDate: string | null
  contractValueKobo: number | null
}

export type DashboardData = {
  statusCounts: {
    active: number
    inactive: number
    draft: number
    pendingSignature: number
  }
  expiringSoonCount: number
  totalActiveValueKobo: number
  actionItems: ActionItem[]
  recentContracts: RecentContract[]
}

function toDisplayStatus(status: ContractStatus): DisplayStatus {
  const map: Record<ContractStatus, DisplayStatus> = {
    DRAFT: 'draft',
    PENDING_SIGNATURE: 'pending_signature',
    ACTIVE: 'active',
    INACTIVE_EXPIRED: 'expired',
    INACTIVE_TERMINATED: 'terminated',
    INACTIVE_SUPERSEDED: 'superseded',
    ARCHIVED: 'archived',
  }
  return map[status]
}

const INACTIVE: ContractStatus[] = ['INACTIVE_EXPIRED', 'INACTIVE_TERMINATED', 'INACTIVE_SUPERSEDED']

export async function getDashboardData(
  workspaceId: string,
  today: Date = new Date()
): Promise<DashboardData> {
  const contracts = await prisma.contract.findMany({
    where: { workspaceId },
    include: {
      counterparty: { select: { name: true } },
      statusEvents: {
        where: { toStatus: 'PENDING_SIGNATURE' },
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  const statusCounts = {
    active: contracts.filter(c => c.status === 'ACTIVE').length,
    inactive: contracts.filter(c => INACTIVE.includes(c.status)).length,
    draft: contracts.filter(c => c.status === 'DRAFT').length,
    pendingSignature: contracts.filter(c => c.status === 'PENDING_SIGNATURE').length,
  }

  const totalActiveValueKobo = contracts
    .filter(c => c.status === 'ACTIVE')
    .reduce((sum, c) => sum + (c.contractValueKobo ?? 0), 0)

  const actionItems: ActionItem[] = []
  let expiringSoonCount = 0

  for (const contract of contracts) {
    const reminder = getReminderInfo(
      {
        status: contract.status,
        endDate: contract.endDate?.toISOString() ?? null,
        noticePeriodDays: contract.noticePeriodDays,
      },
      today
    )

    if (reminder && reminder.urgency !== null) {
      expiringSoonCount++

      if (reminder.noticePeriodDueSoon && reminder.daysUntilLastDayToAct >= 0) {
        const d = reminder.daysUntilLastDayToAct
        actionItems.push({
          id: `${contract.id}-notice`,
          contractId: contract.id,
          contractName: contract.title,
          counterparty: contract.counterparty.name,
          urgency: 'red',
          urgencyLabel: `Notice Period — ${d} Day${d === 1 ? '' : 's'}`,
          urgencyText: `Notice deadline in ${d} day${d === 1 ? '' : 's'}`,
          dueText: `${d} day${d === 1 ? '' : 's'}`,
          actionType: 'notice_period',
          status: 'active',
        })
      }

      if (reminder.isWithin30Days && !reminder.noticePeriodDueSoon) {
        const d = reminder.daysUntilExpiry
        actionItems.push({
          id: `${contract.id}-expiring`,
          contractId: contract.id,
          contractName: contract.title,
          counterparty: contract.counterparty.name,
          urgency: reminder.isWithin7Days ? 'red' : 'amber',
          urgencyLabel: `Expiring in ${d} Day${d === 1 ? '' : 's'}`,
          urgencyText: 'No renewal action taken',
          dueText: `${d} day${d === 1 ? '' : 's'}`,
          actionType: 'expiring',
          status: 'active',
        })
      }
    }

    if (contract.status === 'PENDING_SIGNATURE' && contract.statusEvents.length > 0) {
      const enteredAt = contract.statusEvents[0].createdAt
      const daysPending = Math.floor((today.getTime() - enteredAt.getTime()) / (1000 * 60 * 60 * 24))
      if (daysPending > 7) {
        actionItems.push({
          id: `${contract.id}-pending`,
          contractId: contract.id,
          contractName: contract.title,
          counterparty: contract.counterparty.name,
          urgency: 'amber',
          urgencyLabel: `Pending Signature — ${daysPending} Days`,
          urgencyText: 'Awaiting counterparty signature',
          dueText: `${daysPending} days pending`,
          actionType: 'pending_signature',
          status: 'pending_signature',
        })
      }
    }
  }

  actionItems.sort((a, b) => (a.urgency === b.urgency ? 0 : a.urgency === 'red' ? -1 : 1))

  const recentContracts: RecentContract[] = contracts.slice(0, 5).map(c => ({
    id: c.id,
    title: c.title,
    counterpartyName: c.counterparty.name,
    status: toDisplayStatus(c.status),
    endDate: c.endDate?.toISOString() ?? null,
    contractValueKobo: c.contractValueKobo,
  }))

  return {
    statusCounts,
    expiringSoonCount,
    totalActiveValueKobo,
    actionItems,
    recentContracts,
  }
}
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/contracts/dashboard-queries.ts
git commit -m "feat: add getDashboardData Prisma query using getReminderInfo"
```

---

## Task 3: Server Component page + `DashboardClient` wrapper

**Files:**
- Create: `app/(dashboard)/dashboard/client.tsx`
- Modify: `app/(dashboard)/dashboard/page.tsx`

- [ ] **Step 1: Create `app/(dashboard)/dashboard/client.tsx`**

```tsx
'use client'

import { useRouter } from 'next/navigation'
import { Dashboard } from '@/components/dashboard'
import type { DashboardData } from '@/lib/contracts/dashboard-queries'

export function DashboardClient({ data }: { data: DashboardData }) {
  const router = useRouter()
  return (
    <Dashboard
      data={data}
      onViewContract={(id) => router.push(`/contracts/${id}`)}
      onNavigate={(view) => router.push(`/${view}`)}
    />
  )
}
```

- [ ] **Step 2: Replace `app/(dashboard)/dashboard/page.tsx`**

```tsx
import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getDashboardData } from '@/lib/contracts/dashboard-queries'
import { DashboardClient } from './client'

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) notFound()

  const data = await getDashboardData(member.workspaceId)

  return <DashboardClient data={data} />
}
```

- [ ] **Step 3: Type-check**

```bash
npx tsc --noEmit
```

Expected: one error — `Dashboard` doesn't accept a `data` prop yet. Proceed to Task 4.

- [ ] **Step 4: Commit (even with type error — this is mid-task state)**

Skip commit until Task 4 is done and tsc is clean.

---

## Task 4: Update `components/dashboard.tsx` to accept real data

**Files:**
- Modify: `components/dashboard.tsx`

The component currently reads `mockContracts` and `actionItems` from `lib/mock-data`. Replace those reads with the `data` prop. The component stays `'use client'` — only the data source changes.

- [ ] **Step 1: Update the import block and DashboardProps**

Replace the current top of the file (imports + interface) from:

```tsx
'use client';

import { useState } from 'react';
import { AlertCircle, Clock, RefreshCw, Eye, MoreHorizontal, TrendingUp, FileText, Activity, DollarSign, ChevronRight, Filter } from 'lucide-react';
import { mockContracts, actionItems, formatCurrency, ContractStatus } from '@/lib/mock-data';
import { StatusBadge } from '@/components/status-badge';

interface DashboardProps {
  onViewContract: (id: string) => void;
  onNavigate: (view: string) => void;
}
```

With:

```tsx
'use client';

import { useState } from 'react';
import { AlertCircle, Clock, RefreshCw, Eye, MoreHorizontal, TrendingUp, FileText, Activity, DollarSign, ChevronRight, Filter } from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import type { DashboardData } from '@/lib/contracts/dashboard-queries';

interface DashboardProps {
  data: DashboardData;
  onViewContract: (id: string) => void;
  onNavigate: (view: string) => void;
}
```

- [ ] **Step 2: Replace the mock-derived local variables**

Find this block (lines 44–55 approximately):

```tsx
  const activeContracts = mockContracts.filter(c => c.status === 'active' || c.status === 'expiring_soon' || c.status === 'renewed' || c.status === 'pending_signature');
  const inactiveContracts = mockContracts.filter(c => c.status === 'expired' || c.status === 'terminated' || c.status === 'archived');
  const expiringCount = mockContracts.filter(c => (c.daysUntilExpiry ?? Infinity) <= 30).length;
  const totalValue = mockContracts.reduce((sum, c) => sum + (c.value ?? 0), 0);

  const visibleItems = actionItems.filter(a => !snoozed.includes(a.id));
  const redItems = visibleItems.filter(a => a.urgency === 'red');
  const amberItems = visibleItems.filter(a => a.urgency === 'amber');
  const blueItems = visibleItems.filter(a => a.urgency === 'blue');
  const orderedItems = [...redItems, ...amberItems, ...blueItems];
```

Replace with:

```tsx
  const visibleItems = data.actionItems.filter(a => !snoozed.includes(a.id));
  const redItems = visibleItems.filter(a => a.urgency === 'red');
  const amberItems = visibleItems.filter(a => a.urgency === 'amber');
  const blueItems = visibleItems.filter(a => a.urgency === 'blue');
  const orderedItems = [...redItems, ...amberItems, ...blueItems];
```

- [ ] **Step 3: Replace the stats array**

Find the `const stats = [...]` block (lines 57–98 approximately):

```tsx
  const stats = [
    {
      label: 'Active Contracts',
      value: activeContracts.length,
      sub: `${mockContracts.filter(c => c.status === 'pending_signature').length} pending signature`,
      ...
    },
    {
      label: 'Inactive Contracts',
      value: inactiveContracts.length,
      sub: `${mockContracts.filter(c => c.status === 'expired').length} expired`,
      ...
    },
    {
      label: 'Expiring This Month',
      value: expiringCount,
      ...
    },
    {
      label: 'Total Value Under Mgmt',
      value: formatCurrency(totalValue),
      ...
    },
  ];
```

Replace with:

```tsx
  const { statusCounts, expiringSoonCount, totalActiveValueKobo } = data;

  function formatKobo(kobo: number): string {
    const naira = kobo / 100;
    if (naira >= 1_000_000) return `₦${(naira / 1_000_000).toFixed(1)}M`;
    if (naira >= 1_000) return `₦${(naira / 1_000).toFixed(0)}k`;
    return `₦${naira.toLocaleString()}`;
  }

  const stats = [
    {
      label: 'Active Contracts',
      value: statusCounts.active,
      sub: `${statusCounts.pendingSignature} pending signature`,
      icon: FileText,
      iconBg: 'bg-indigo-50',
      iconColor: 'text-indigo-600',
      trend: null,
      trendUp: null,
    },
    {
      label: 'Inactive Contracts',
      value: statusCounts.inactive,
      sub: `${statusCounts.draft} drafts`,
      icon: Activity,
      iconBg: 'bg-gray-50',
      iconColor: 'text-gray-500',
      trend: null,
      trendUp: null,
    },
    {
      label: 'Expiring Soon',
      value: expiringSoonCount,
      sub: 'Within 60 days',
      icon: Clock,
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-600',
      trend: redItems.length > 0 ? `${redItems.length} critical` : null,
      trendUp: false,
    },
    {
      label: 'Total Value Under Mgmt',
      value: formatKobo(totalActiveValueKobo),
      sub: 'Across active contracts',
      icon: DollarSign,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
      trend: null,
      trendUp: null,
    },
  ];
```

- [ ] **Step 4: Replace the Recent Contracts section**

Find the recent contracts `.map` block (around line 268):

```tsx
          {mockContracts.slice(0, 5).map((contract) => (
            <div
              key={contract.id}
              ...
              onClick={() => onViewContract(contract.id)}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span ... >{contract.name}</span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span ... >{contract.counterparty}</span>
                  <span ...>·</span>
                  <span ... >{contract.category}</span>
                </div>
              </div>
              <StatusBadge status={contract.status} size="sm" />
              <div className="text-right flex-shrink-0">
                <div ... >{formatCurrency(contract.value)}</div>
                <div ... >{contract.endDate ? `Ends ${contract.endDate}` : 'Open-ended'}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300" />
            </div>
          ))}
```

Replace with:

```tsx
          {data.recentContracts.map((contract) => (
            <div
              key={contract.id}
              className="flex items-center gap-4 px-5 py-3 hover:bg-gray-50/50 cursor-pointer transition-colors"
              onClick={() => onViewContract(contract.id)}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-gray-900 truncate" style={{ fontSize: '13px', fontWeight: 500 }}>{contract.title}</span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-gray-400" style={{ fontSize: '11.5px' }}>{contract.counterpartyName}</span>
                </div>
              </div>
              <StatusBadge status={contract.status} size="sm" />
              <div className="text-right flex-shrink-0">
                <div className="text-gray-700" style={{ fontSize: '12.5px', fontWeight: 500 }}>
                  {contract.contractValueKobo !== null ? formatKobo(contract.contractValueKobo) : '—'}
                </div>
                <div className="text-gray-400" style={{ fontSize: '11px' }}>
                  {contract.endDate
                    ? `Ends ${new Date(contract.endDate).toLocaleDateString('en-NG', { year: 'numeric', month: 'short', day: 'numeric' })}`
                    : 'Open-ended'}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300" />
            </div>
          ))}
```

Also add an empty state for when there are no recent contracts, right after the map:

```tsx
          {data.recentContracts.length === 0 && (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-gray-400" style={{ fontSize: '13px' }}>No contracts yet. Create your first one.</p>
            </div>
          )}
```

- [ ] **Step 5: Update the `export function Dashboard` signature**

```tsx
export function Dashboard({ data, onViewContract, onNavigate }: DashboardProps) {
```

- [ ] **Step 6: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 7: Lint**

```bash
npm run lint
```

Expected: 0 errors (18 warnings are pre-existing `<img>` warnings, acceptable).

- [ ] **Step 8: Run full test suite**

```bash
npm run test
```

Expected: all tests pass (the reminders tests + all 59 existing).

- [ ] **Step 9: Commit**

```bash
git add app/(dashboard)/dashboard/page.tsx app/(dashboard)/dashboard/client.tsx components/dashboard.tsx lib/contracts/dashboard-queries.ts
git commit -m "feat: wire dashboard to real Prisma data via getDashboardData"
```

---

## Manual Verify (per ROADMAP.md)

1. `npm run dev`, open http://localhost:3000/dashboard
2. Create 3 contracts:
   - Contract A: ACTIVE, end date 5 days from today, 30-day notice period → notice deadline already passed, daysUntilExpiry=5 → red, notice period action item
   - Contract B: ACTIVE, end date 25 days from today, 0-day notice period → amber expiring action item
   - Contract C: ACTIVE, end date 90 days from today → no action item (beyond 60 days)
3. Confirm dashboard shows:
   - Active count = 3
   - Expiring Soon count = 2 (A and B)
   - Priority Actions panel shows Contract A as red, Contract B as amber
   - Contract C does not appear in Priority Actions
   - Recent Contracts list shows all 3 real contracts (not mock data)
4. Create Contract D: DRAFT, no end date → confirm it appears in draft count, not in Priority Actions
