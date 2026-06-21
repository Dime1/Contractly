# Milestone 7 — Contract Repository Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace mock data in the Contract Repository (`/contracts`) with real Prisma data, add a proper empty state, and provide a seed script for demos.

**Architecture:** A new `getContractList` query returns `ContractListItem[]` (serializable, RSC-safe). The `/contracts/[page.tsx]` becomes a Server Component — same pattern as the dashboard. A thin `ContractRepositoryClient` holds the `useRouter` hooks. `ContractRepository` is refactored to accept `contracts: ContractListItem[]` as a prop instead of importing `mockContracts`. The `ROADMAP.md` Milestone 7 items "empty states" and "seed script" are included here.

**Tech Stack:** Prisma 6 + Supabase PostgreSQL, Next.js Server Components, `date-fns` not used (inline date math consistent with `lib/lifecycle/reminders.ts`).

---

## File Map

| Path | Status | Responsibility |
|------|--------|----------------|
| `lib/contracts/list-query.ts` | Create | `ContractListItem` type + `getContractList` Prisma query |
| `lib/contracts/__tests__/list-query.test.ts` | Create | 5 unit tests |
| `app/(dashboard)/contracts/page.tsx` | Modify | Convert to Server Component; fetch data; render `ContractRepositoryClient` |
| `components/contract-repository-client.tsx` | Create | Thin `'use client'` wrapper with `useRouter` |
| `components/contract-repository.tsx` | Modify | Accept `contracts: ContractListItem[]` prop; remove mock data; update filtering, sorting, display |
| `prisma/seed.ts` | Create | Seed demo contracts for a given `SEED_USER_ID` |

---

## Task 1: `getContractList` Prisma query (TDD)

**Files:**
- Create: `lib/contracts/list-query.ts`
- Create: `lib/contracts/__tests__/list-query.test.ts`

- [ ] **Step 1: Write failing tests**

Create `lib/contracts/__tests__/list-query.test.ts`:

```ts
import { getContractList } from '../list-query'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: { contract: { findMany: jest.fn() } },
}))

const baseContract = {
  id: 'ct-1',
  title: 'Service Agreement',
  status: 'ACTIVE' as const,
  category: 'VENDOR_SUPPLIER' as const,
  contractValueKobo: 500_000,
  endDate: null,
  createdAt: new Date('2026-01-01'),
  counterparty: { name: 'Acme Corp' },
}

beforeEach(() => jest.clearAllMocks())

describe('getContractList', () => {
  it('returns empty array when no contracts', async () => {
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    const result = await getContractList('ws-1')
    expect(result).toEqual([])
  })

  it('maps contract fields to ContractListItem', async () => {
    jest.mocked(prisma.contract.findMany).mockResolvedValue([baseContract] as never)
    const [item] = await getContractList('ws-1')
    expect(item).toMatchObject({
      id: 'ct-1',
      title: 'Service Agreement',
      status: 'ACTIVE',
      category: 'VENDOR_SUPPLIER',
      counterpartyName: 'Acme Corp',
      contractValueKobo: 500_000,
    })
  })

  it('returns null daysUntilExpiry when endDate is null', async () => {
    jest.mocked(prisma.contract.findMany).mockResolvedValue([baseContract] as never)
    const [item] = await getContractList('ws-1')
    expect(item.daysUntilExpiry).toBeNull()
    expect(item.endDate).toBeNull()
  })

  it('computes positive daysUntilExpiry for future endDate', async () => {
    const futureDate = new Date(Date.now() + 30 * 86_400_000)
    const contract = { ...baseContract, endDate: futureDate }
    jest.mocked(prisma.contract.findMany).mockResolvedValue([contract] as never)
    const [item] = await getContractList('ws-1')
    expect(item.daysUntilExpiry).toBeGreaterThan(28)
    expect(item.daysUntilExpiry).toBeLessThan(32)
    expect(item.endDate).toBe(futureDate.toISOString())
  })

  it('passes workspaceId to findMany where clause', async () => {
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    await getContractList('ws-abc')
    expect(prisma.contract.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId: 'ws-abc' } })
    )
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd /Users/dimeji/docs/Contractly && npx jest lib/contracts/__tests__/list-query.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module '../list-query'`

- [ ] **Step 3: Implement the query**

Create `lib/contracts/list-query.ts`:

```ts
import { prisma } from '@/lib/db/client'
import type { ContractStatus, ContractCategory } from '@prisma/client'

export type ContractListItem = {
  id: string
  title: string
  status: ContractStatus
  category: ContractCategory
  counterpartyName: string
  contractValueKobo: number | null
  endDate: string | null
  daysUntilExpiry: number | null
}

const MS_PER_DAY = 1000 * 60 * 60 * 24

export async function getContractList(workspaceId: string): Promise<ContractListItem[]> {
  const contracts = await prisma.contract.findMany({
    where: { workspaceId },
    include: { counterparty: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
  })

  const today = new Date()

  return contracts.map(c => ({
    id: c.id,
    title: c.title,
    status: c.status,
    category: c.category,
    counterpartyName: c.counterparty.name,
    contractValueKobo: c.contractValueKobo,
    endDate: c.endDate?.toISOString() ?? null,
    daysUntilExpiry: c.endDate
      ? Math.ceil((c.endDate.getTime() - today.getTime()) / MS_PER_DAY)
      : null,
  }))
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx jest lib/contracts/__tests__/list-query.test.ts --no-coverage
```

Expected: 5 tests passing.

- [ ] **Step 5: Run full suite**

```bash
npm test -- --no-coverage
```

Expected: all tests passing.

- [ ] **Step 6: Commit**

```bash
git add lib/contracts/list-query.ts lib/contracts/__tests__/list-query.test.ts
git commit -m "feat: add getContractList Prisma query with ContractListItem type"
```

---

## Task 2: Wire `/contracts` page as Server Component

**Files:**
- Modify: `app/(dashboard)/contracts/page.tsx`
- Create: `components/contract-repository-client.tsx`

No new unit tests needed (same Server Component pattern as `app/(dashboard)/dashboard/page.tsx`). TypeScript + build verify correctness.

- [ ] **Step 1: Create the thin client wrapper**

Create `components/contract-repository-client.tsx`:

```tsx
'use client'

import { useRouter } from 'next/navigation'
import { ContractRepository } from '@/components/contract-repository'
import type { ContractListItem } from '@/lib/contracts/list-query'

interface Props {
  contracts: ContractListItem[]
}

export function ContractRepositoryClient({ contracts }: Props) {
  const router = useRouter()
  return (
    <ContractRepository
      contracts={contracts}
      onViewContract={(id) => router.push(`/contracts/${id}`)}
      onNewContract={() => router.push('/contracts/new')}
    />
  )
}
```

- [ ] **Step 2: Convert `page.tsx` to a Server Component**

Replace the entire contents of `app/(dashboard)/contracts/page.tsx` with:

```tsx
import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractList } from '@/lib/contracts/list-query'
import { ContractRepositoryClient } from '@/components/contract-repository-client'

export default async function ContractsPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) notFound()

  const contracts = await getContractList(member.workspaceId)

  return <ContractRepositoryClient contracts={contracts} />
}
```

- [ ] **Step 3: Run full suite to confirm no regressions**

```bash
npm test -- --no-coverage
```

Expected: all tests passing.

- [ ] **Step 4: Commit**

```bash
git add "app/(dashboard)/contracts/page.tsx" components/contract-repository-client.tsx
git commit -m "feat: convert contracts page to Server Component, add ContractRepositoryClient wrapper"
```

---

## Task 3: Refactor `ContractRepository` to use real data

**Files:**
- Modify: `components/contract-repository.tsx`

This is a full replacement of the file. The logic (filtering, sorting, search) stays the same — only the data shape changes. The Owner column is removed for MVP-1 (owner names require N+1 Supabase Admin API calls; known gap). The category filter now uses Prisma enum values.

- [ ] **Step 1: Replace `components/contract-repository.tsx` entirely**

Write the following complete file:

```tsx
'use client';

import { useState, useMemo } from 'react';
import { Search, ChevronDown, ChevronUp, SlidersHorizontal, X, Eye, Download, MoreHorizontal } from 'lucide-react';
import type { ContractStatus, ContractCategory } from '@prisma/client';
import { StatusBadge } from '@/components/status-badge';
import type { ContractListItem } from '@/lib/contracts/list-query';

type DisplayStatus =
  | 'draft' | 'pending_signature' | 'active' | 'expiring_soon'
  | 'expired' | 'terminated' | 'superseded' | 'archived';

function toDisplayStatus(status: ContractStatus, daysUntilExpiry: number | null): DisplayStatus {
  if (status === 'ACTIVE' && daysUntilExpiry !== null && daysUntilExpiry >= 0 && daysUntilExpiry <= 60) {
    return 'expiring_soon';
  }
  const map: Record<ContractStatus, DisplayStatus> = {
    DRAFT: 'draft',
    PENDING_SIGNATURE: 'pending_signature',
    ACTIVE: 'active',
    INACTIVE_EXPIRED: 'expired',
    INACTIVE_TERMINATED: 'terminated',
    INACTIVE_SUPERSEDED: 'superseded',
    ARCHIVED: 'archived',
  };
  return map[status] ?? 'draft';
}

const CATEGORY_LABELS: Record<ContractCategory, string> = {
  VENDOR_SUPPLIER: 'Vendor / Supplier',
  CLIENT_CUSTOMER: 'Client / Customer',
  DISTRIBUTION_RESELLER: 'Distribution & Reseller',
  LOAN_FINANCING: 'Loan & Financing',
  EMPLOYMENT: 'Employment',
  CONTRACTOR_FREELANCER: 'Contractor / Freelancer',
  NDA: 'NDA',
  TERMINATION_SETTLEMENT: 'Termination & Settlement',
  LEASE_TENANCY: 'Lease & Tenancy',
  PARTNERSHIP_JV: 'Partnership & JV',
  SHAREHOLDER_GOVERNANCE: 'Shareholder & Governance',
  OTHER: 'Other',
};

function formatKobo(kobo: number | null): string {
  if (kobo === null) return '—';
  const n = kobo / 100;
  if (n >= 1_000_000) return `₦${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `₦${(n / 1_000).toFixed(0)}k`;
  return `₦${n.toLocaleString()}`;
}

function formatEndDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

interface ContractRepositoryProps {
  contracts: ContractListItem[];
  onViewContract: (id: string) => void;
  onNewContract?: () => void;
}

type TabId = 'active' | 'inactive' | 'drafts';
type SortField = 'name' | 'counterparty' | 'value' | 'endDate' | 'status';
type SortDir = 'asc' | 'desc';

const ACTIVE_STATUSES: ContractStatus[] = ['ACTIVE', 'PENDING_SIGNATURE'];
const INACTIVE_STATUSES: ContractStatus[] = ['INACTIVE_EXPIRED', 'INACTIVE_TERMINATED', 'INACTIVE_SUPERSEDED', 'ARCHIVED'];
const DRAFT_STATUSES: ContractStatus[] = ['DRAFT'];

export function ContractRepository({ contracts, onViewContract, onNewContract }: ContractRepositoryProps) {
  const [activeTab, setActiveTab] = useState<TabId>('active');
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [showFilters, setShowFilters] = useState(false);
  const [filterStatus, setFilterStatus] = useState<ContractStatus | ''>('');
  const [filterCategory, setFilterCategory] = useState<ContractCategory | ''>('');

  const tabContracts = useMemo(() => {
    const set = activeTab === 'active' ? ACTIVE_STATUSES : activeTab === 'inactive' ? INACTIVE_STATUSES : DRAFT_STATUSES;
    return contracts.filter(c => set.includes(c.status));
  }, [contracts, activeTab]);

  const filtered = useMemo(() => {
    return tabContracts
      .filter(c => {
        const q = search.toLowerCase();
        const matchSearch = !search ||
          c.title.toLowerCase().includes(q) ||
          c.counterpartyName.toLowerCase().includes(q);
        const matchStatus = !filterStatus || c.status === filterStatus;
        const matchCategory = !filterCategory || c.category === filterCategory;
        return matchSearch && matchStatus && matchCategory;
      })
      .sort((a, b) => {
        let av: string | number = '';
        let bv: string | number = '';
        if (sortField === 'name') { av = a.title; bv = b.title; }
        else if (sortField === 'counterparty') { av = a.counterpartyName; bv = b.counterpartyName; }
        else if (sortField === 'value') { av = a.contractValueKobo ?? 0; bv = b.contractValueKobo ?? 0; }
        else if (sortField === 'endDate') { av = a.endDate ?? '9999-12-31T00:00:00.000Z'; bv = b.endDate ?? '9999-12-31T00:00:00.000Z'; }
        else if (sortField === 'status') { av = a.status; bv = b.status; }
        const cmp = av < bv ? -1 : av > bv ? 1 : 0;
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [tabContracts, search, sortField, sortDir, filterStatus, filterCategory]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ChevronDown className="w-3 h-3 text-gray-300" />;
    return sortDir === 'asc'
      ? <ChevronUp className="w-3 h-3 text-gray-500" />
      : <ChevronDown className="w-3 h-3 text-gray-500" />;
  };

  const tabs: { id: TabId; label: string; count: number }[] = [
    { id: 'active', label: 'Active Contracts', count: contracts.filter(c => ACTIVE_STATUSES.includes(c.status)).length },
    { id: 'inactive', label: 'Inactive Contracts', count: contracts.filter(c => INACTIVE_STATUSES.includes(c.status)).length },
    { id: 'drafts', label: 'Drafts', count: contracts.filter(c => DRAFT_STATUSES.includes(c.status)).length },
  ];

  if (contracts.length === 0) {
    return (
      <div className="flex flex-col h-full">
        <div className="bg-white border-b border-gray-200 px-6">
          <div className="flex items-center gap-0">
            {tabs.map(tab => (
              <button key={tab.id} className="flex items-center gap-2 px-4 py-4 border-b-2 border-transparent text-gray-400 cursor-default" style={{ fontSize: '13.5px' }}>
                {tab.label}
                <span className="px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-400" style={{ fontSize: '11px', fontWeight: 600 }}>0</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <div className="w-16 h-16 rounded-xl bg-indigo-50 flex items-center justify-center">
            <Search className="w-7 h-7 text-indigo-300" />
          </div>
          <p className="text-gray-700 font-semibold" style={{ fontSize: '14px' }}>No contracts yet</p>
          <p className="text-gray-400" style={{ fontSize: '13px' }}>Add your first contract to get started.</p>
          {onNewContract && (
            <button
              onClick={onNewContract}
              className="mt-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
              style={{ fontSize: '13px', fontWeight: 500 }}
            >
              New Contract
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Tabs */}
      <div className="bg-white border-b border-gray-200 px-6">
        <div className="flex items-center gap-0">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-4 border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
              style={{ fontSize: '13.5px', fontWeight: activeTab === tab.id ? 600 : 400 }}
            >
              {tab.label}
              <span className={`px-1.5 py-0.5 rounded-md ${
                activeTab === tab.id ? 'bg-indigo-50 text-indigo-600' : 'bg-gray-100 text-gray-500'
              }`} style={{ fontSize: '11px', fontWeight: 600 }}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border-b border-gray-100 px-6 py-3 flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name or counterparty..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300"
            style={{ fontSize: '13px' }}
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2">
              <X className="w-3.5 h-3.5 text-gray-400" />
            </button>
          )}
        </div>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
            showFilters ? 'border-indigo-300 bg-indigo-50 text-indigo-600' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
          }`}
          style={{ fontSize: '13px' }}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Filters
          {(filterStatus || filterCategory) && (
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
          )}
        </button>

        <div className="flex-1" />
        <span className="text-gray-400" style={{ fontSize: '12.5px' }}>{filtered.length} contracts</span>

        <button
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
          style={{ fontSize: '13px' }}
        >
          <Download className="w-3.5 h-3.5" />
          Export
        </button>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="bg-gray-50 border-b border-gray-200 px-6 py-3 flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-gray-600" style={{ fontSize: '12px', fontWeight: 500 }}>Status</label>
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value as ContractStatus | '')}
              className="px-2.5 py-1.5 border border-gray-200 rounded-lg bg-white text-gray-700 outline-none"
              style={{ fontSize: '12.5px' }}
            >
              <option value="">All</option>
              <option value="ACTIVE">Active</option>
              <option value="PENDING_SIGNATURE">Pending Signature</option>
              <option value="DRAFT">Draft</option>
              <option value="INACTIVE_EXPIRED">Expired</option>
              <option value="INACTIVE_TERMINATED">Terminated</option>
              <option value="INACTIVE_SUPERSEDED">Superseded</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-gray-600" style={{ fontSize: '12px', fontWeight: 500 }}>Category</label>
            <select
              value={filterCategory}
              onChange={e => setFilterCategory(e.target.value as ContractCategory | '')}
              className="px-2.5 py-1.5 border border-gray-200 rounded-lg bg-white text-gray-700 outline-none"
              style={{ fontSize: '12.5px' }}
            >
              <option value="">All</option>
              {(Object.keys(CATEGORY_LABELS) as ContractCategory[]).map(c => (
                <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
              ))}
            </select>
          </div>
          {(filterStatus || filterCategory) && (
            <button
              onClick={() => { setFilterStatus(''); setFilterCategory(''); }}
              className="flex items-center gap-1 text-gray-400 hover:text-gray-600 transition-colors"
              style={{ fontSize: '12px' }}
            >
              <X className="w-3 h-3" />
              Clear all
            </button>
          )}
        </div>
      )}

      {/* Table */}
      <div className="flex-1 overflow-auto bg-white">
        <table className="w-full" style={{ minWidth: '860px' }}>
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/50">
              {[
                { label: 'Contract Name', field: 'name' as SortField },
                { label: 'Counterparty', field: 'counterparty' as SortField },
                { label: 'Category', field: null },
                { label: 'Status', field: 'status' as SortField },
                { label: 'Value', field: 'value' as SortField },
                { label: 'End Date', field: 'endDate' as SortField },
                { label: '', field: null },
              ].map((col, i) => (
                <th
                  key={i}
                  className={`px-4 py-3 text-left ${col.field ? 'cursor-pointer hover:bg-gray-100 select-none' : ''}`}
                  style={{ fontSize: '11.5px', fontWeight: 600, color: '#6b7280' }}
                  onClick={() => col.field && toggleSort(col.field)}
                >
                  {col.label && (
                    <div className="flex items-center gap-1">
                      {col.label}
                      {col.field && <SortIcon field={col.field} />}
                    </div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map(contract => (
              <tr
                key={contract.id}
                className="hover:bg-gray-50/50 cursor-pointer transition-colors group"
                onClick={() => onViewContract(contract.id)}
              >
                <td className="px-4 py-3.5">
                  <div className="text-gray-900" style={{ fontSize: '13.5px', fontWeight: 500 }}>{contract.title}</div>
                </td>
                <td className="px-4 py-3.5">
                  <span className="text-gray-600" style={{ fontSize: '13px' }}>{contract.counterpartyName}</span>
                </td>
                <td className="px-4 py-3.5">
                  <span className="inline-flex px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 border border-gray-200" style={{ fontSize: '11px', fontWeight: 500 }}>
                    {CATEGORY_LABELS[contract.category]}
                  </span>
                </td>
                <td className="px-4 py-3.5">
                  <StatusBadge status={toDisplayStatus(contract.status, contract.daysUntilExpiry) as any} size="sm" />
                </td>
                <td className="px-4 py-3.5">
                  <span className="text-gray-700" style={{ fontSize: '13px', fontWeight: 500 }}>
                    {formatKobo(contract.contractValueKobo)}
                  </span>
                </td>
                <td className="px-4 py-3.5">
                  {contract.endDate ? (
                    <div>
                      <div className="text-gray-700" style={{ fontSize: '12.5px' }}>{formatEndDate(contract.endDate)}</div>
                      {contract.daysUntilExpiry !== null && contract.daysUntilExpiry <= 60 && (
                        <div
                          className={`mt-0.5 ${contract.daysUntilExpiry <= 7 ? 'text-red-500' : 'text-amber-600'}`}
                          style={{ fontSize: '11px', fontWeight: 500 }}
                        >
                          {contract.daysUntilExpiry}d remaining
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-gray-400" style={{ fontSize: '12.5px' }}>Open-ended</span>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                      onClick={e => { e.stopPropagation(); onViewContract(contract.id); }}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                      onClick={e => e.stopPropagation()}
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-16 text-center">
                  <p className="text-gray-400" style={{ fontSize: '13.5px' }}>No contracts match your search or filters.</p>
                  <button
                    onClick={() => { setSearch(''); setFilterStatus(''); setFilterCategory(''); }}
                    className="mt-2 text-indigo-600 hover:underline"
                    style={{ fontSize: '12.5px' }}
                  >
                    Clear filters
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Run build to verify TypeScript**

```bash
cd /Users/dimeji/docs/Contractly && npm run build
```

Expected: clean build — no TypeScript errors. The old `ContractRepositoryProps` no longer had a `contracts` prop, so TypeScript will confirm both the component and its call sites in `contract-repository-client.tsx` are aligned.

If you see "Property 'contracts' does not exist on type 'ContractRepositoryProps'", that means `contract-repository-client.tsx` from Task 2 wasn't created correctly — re-read it.

- [ ] **Step 3: Run full test suite**

```bash
npm test -- --no-coverage
```

Expected: all tests passing.

- [ ] **Step 4: Commit**

```bash
git add components/contract-repository.tsx
git commit -m "feat: wire ContractRepository to real Prisma data, add empty state"
```

---

## Task 4: Seed script for demo data

**Files:**
- Create: `prisma/seed.ts`

The seed script creates a workspace + realistic demo contracts for a given authenticated Supabase user. Run it once to populate data for a demo or manual walkthrough.

- [ ] **Step 1: Create `prisma/seed.ts`**

```ts
// Run: SEED_USER_ID=<your-supabase-user-uuid> npx tsx prisma/seed.ts
import { PrismaClient } from '@prisma/client'
import type { ContractStatus, ContractCategory, RenewalType, CounterpartyRole } from '@prisma/client'
import { config } from 'dotenv'

config({ path: '.env.local' })

const prisma = new PrismaClient()

const userId = process.env.SEED_USER_ID
if (!userId) {
  console.error(
    'Missing SEED_USER_ID.\n' +
    'Usage: SEED_USER_ID=<your-supabase-uuid> npx tsx prisma/seed.ts\n' +
    'Find your user UUID in Supabase dashboard → Authentication → Users.'
  )
  process.exit(1)
}

const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000)

async function main() {
  const existing = await prisma.workspaceMember.findFirst({ where: { userId } })

  let workspaceId: string
  let memberId: string

  if (existing) {
    workspaceId = existing.workspaceId
    memberId = existing.id
    console.log(`Reusing workspace ${workspaceId}`)
  } else {
    const ws = await prisma.workspace.create({ data: { name: 'Contractly Demo' } })
    const m = await prisma.workspaceMember.create({
      data: { workspaceId: ws.id, userId, role: 'admin' },
    })
    workspaceId = ws.id
    memberId = m.id
    console.log(`Created workspace ${workspaceId}`)
  }

  // Counterparties
  const counterparties = await Promise.all([
    prisma.counterparty.create({ data: { workspaceId, name: 'Dangote Industries Ltd', role: 'VENDOR' as CounterpartyRole } }),
    prisma.counterparty.create({ data: { workspaceId, name: 'Safaricom Nigeria', role: 'CLIENT' as CounterpartyRole } }),
    prisma.counterparty.create({ data: { workspaceId, name: 'GTBank PLC', role: 'CLIENT' as CounterpartyRole } }),
    prisma.counterparty.create({ data: { workspaceId, name: 'Lekki Logistics Park Ltd', role: 'LANDLORD' as CounterpartyRole } }),
    prisma.counterparty.create({ data: { workspaceId, name: 'Adeola Ipaye & Associates', role: 'CONTRACTOR' as CounterpartyRole } }),
  ])
  const [dangote, safaricom, gtbank, lekki, adeola] = counterparties

  type SeedContract = {
    title: string
    category: ContractCategory
    counterpartyId: string
    status: ContractStatus
    renewalType: RenewalType
    effectiveDate: Date
    endDate: Date | null
    noticePeriodDays: number
    contractValueKobo: number | null
  }

  const seedContracts: SeedContract[] = [
    {
      title: 'Annual Software License — Dangote',
      category: 'VENDOR_SUPPLIER',
      counterpartyId: dangote.id,
      status: 'ACTIVE',
      renewalType: 'AUTO_EVERGREEN',
      effectiveDate: daysFromNow(-365),
      endDate: daysFromNow(45),
      noticePeriodDays: 30,
      contractValueKobo: 12_000_000 * 100,
    },
    {
      title: 'Office Space Lease — Lekki',
      category: 'LEASE_TENANCY',
      counterpartyId: lekki.id,
      status: 'ACTIVE',
      renewalType: 'FIXED_TERM',
      effectiveDate: daysFromNow(-180),
      endDate: daysFromNow(185),
      noticePeriodDays: 60,
      contractValueKobo: 5_400_000 * 100,
    },
    {
      title: 'Master Service Agreement — Safaricom',
      category: 'CLIENT_CUSTOMER',
      counterpartyId: safaricom.id,
      status: 'ACTIVE',
      renewalType: 'FIXED_TERM',
      effectiveDate: daysFromNow(-90),
      endDate: daysFromNow(275),
      noticePeriodDays: 30,
      contractValueKobo: 8_500_000 * 100,
    },
    {
      title: 'Overdraft Facility — GTBank',
      category: 'LOAN_FINANCING',
      counterpartyId: gtbank.id,
      status: 'PENDING_SIGNATURE',
      renewalType: 'ONE_TIME',
      effectiveDate: daysFromNow(-7),
      endDate: daysFromNow(358),
      noticePeriodDays: 90,
      contractValueKobo: 50_000_000 * 100,
    },
    {
      title: 'Legal Retainer — Adeola Ipaye',
      category: 'CONTRACTOR_FREELANCER',
      counterpartyId: adeola.id,
      status: 'DRAFT',
      renewalType: 'MANUAL',
      effectiveDate: daysFromNow(0),
      endDate: daysFromNow(365),
      noticePeriodDays: 30,
      contractValueKobo: 1_800_000 * 100,
    },
    {
      title: 'NDA — Dangote New Product Line',
      category: 'NDA',
      counterpartyId: dangote.id,
      status: 'INACTIVE_EXPIRED',
      renewalType: 'ONE_TIME',
      effectiveDate: daysFromNow(-730),
      endDate: daysFromNow(-365),
      noticePeriodDays: 30,
      contractValueKobo: null,
    },
    {
      title: 'Distribution Agreement — Safaricom',
      category: 'DISTRIBUTION_RESELLER',
      counterpartyId: safaricom.id,
      status: 'ACTIVE',
      renewalType: 'AUTO_EVERGREEN',
      effectiveDate: daysFromNow(-60),
      endDate: daysFromNow(20),
      noticePeriodDays: 14,
      contractValueKobo: 3_200_000 * 100,
    },
  ]

  for (const c of seedContracts) {
    const contract = await prisma.contract.create({
      data: {
        ...c,
        workspaceId,
        ownerId: memberId,
        statusEvents: {
          create: {
            toStatus: c.status,
            triggeredBy: 'seed',
          },
        },
      },
    })
    console.log(`  ✓ ${contract.title} [${contract.status}]`)
  }

  console.log(`\nSeeded ${seedContracts.length} contracts into workspace ${workspaceId}.`)
}

main()
  .catch(e => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
```

- [ ] **Step 2: Run the seed script**

Get your Supabase user UUID from **Supabase dashboard → Authentication → Users → copy your user's UUID**, then:

```bash
cd /Users/dimeji/docs/Contractly
SEED_USER_ID=<paste-your-uuid> npx tsx prisma/seed.ts
```

Expected output:
```
Created workspace cm... (or "Reusing workspace cm...")
  ✓ Annual Software License — Dangote [ACTIVE]
  ✓ Office Space Lease — Lekki [ACTIVE]
  ✓ Master Service Agreement — Safaricom [ACTIVE]
  ✓ Overdraft Facility — GTBank [PENDING_SIGNATURE]
  ✓ Legal Retainer — Adeola Ipaye [DRAFT]
  ✓ NDA — Dangote New Product Line [INACTIVE_EXPIRED]
  ✓ Distribution Agreement — Safaricom [ACTIVE]

Seeded 7 contracts into workspace cm...
```

- [ ] **Step 3: Verify in the app**

Open `http://localhost:3000/contracts` in the browser. You should see:
- Active tab: 5 contracts (3 ACTIVE + 1 PENDING_SIGNATURE + 1 ACTIVE expiring in 20 days)
- Inactive tab: 1 contract (NDA expired)
- Drafts tab: 1 contract (Legal Retainer)

Note: if you run the seed script twice, you'll get duplicate counterparties and contracts. Re-running is safe only if `SEED_USER_ID` was wrong the first time (it'll create a new workspace). If you need a clean reset, delete the workspace from Prisma Studio (`npx prisma studio`) first.

- [ ] **Step 4: Commit**

```bash
git add prisma/seed.ts
git commit -m "feat: add seed script for demo contracts"
```

---

## Manual Verification

After all tasks:

1. `npm run dev`
2. Log in. Navigate to `/contracts`.
3. **Empty state:** Create a fresh workspace (no contracts) and verify the empty state CTA renders.
4. **Seeded data:** Run the seed script for your user, reload `/contracts` — 5 active, 1 inactive, 1 draft.
5. **Tabs:** Click each tab. Counts update. Search filters within the active tab.
6. **Filters:** Open filters panel. Filter by Status `ACTIVE` — only active rows appear. Filter by Category — works. Clear all — all rows return.
7. **Sort:** Click "Value" header — contracts sort ascending by kobo. Click again — descending.
8. **Expiring soon:** "Distribution Agreement — Safaricom" (endDate +20 days) should show an amber "Expiring Soon" badge and "20d remaining" under the date.
9. **Click a row:** navigates to `/contracts/[id]` contract detail page.
10. **New Contract button** in the header still works.

---

## Self-Review Checklist

- [x] **Spec coverage:** ROADMAP Milestone 7 items: empty state ✓, seed script ✓, real data in ContractRepository ✓
- [x] **No placeholders:** all code blocks complete
- [x] **Type consistency:** `ContractListItem` defined in `list-query.ts`, imported in `contract-repository.tsx` and `contract-repository-client.tsx` — same type throughout
- [x] **Status mapping:** all 7 Prisma `ContractStatus` values covered in `toDisplayStatus` record — exhaustive
- [x] **Category labels:** all 12 Prisma `ContractCategory` values covered in `CATEGORY_LABELS` record — exhaustive
- [x] **Seed contracts covers all 3 tabs:** active (4 contracts), inactive (1), drafts (1) — tabs all non-empty after seeding
- [x] **Known gap noted:** Owner column removed for MVP-1 (no user display name in Prisma — requires N+1 Supabase Admin API calls). Noted. Fix post-MVP by adding `displayName` to `WorkspaceMember` or caching in a separate table.
