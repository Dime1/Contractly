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

const STATUS_LABELS: Record<ContractStatus, string> = {
  DRAFT: 'Draft',
  PENDING_SIGNATURE: 'Pending Signature',
  ACTIVE: 'Active',
  INACTIVE_EXPIRED: 'Expired',
  INACTIVE_TERMINATED: 'Terminated',
  INACTIVE_SUPERSEDED: 'Superseded',
  ARCHIVED: 'Archived',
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
  onExport?: () => void;
  // URL-driven initial values + callbacks (optional — omit when used standalone)
  initialSearch?: string;
  initialStatus?: string;
  initialCategory?: string;
  onSearchChange?: (value: string) => void;
  onStatusChange?: (value: string) => void;
  onCategoryChange?: (value: string) => void;
}

type TabId = 'active' | 'inactive' | 'drafts';
type SortField = 'name' | 'counterparty' | 'value' | 'endDate' | 'status';
type SortDir = 'asc' | 'desc';

const ACTIVE_STATUSES: ContractStatus[] = ['ACTIVE', 'PENDING_SIGNATURE'];
const INACTIVE_STATUSES: ContractStatus[] = ['INACTIVE_EXPIRED', 'INACTIVE_TERMINATED', 'INACTIVE_SUPERSEDED', 'ARCHIVED'];
const DRAFT_STATUSES: ContractStatus[] = ['DRAFT'];

export function ContractRepository({
  contracts,
  onViewContract,
  onNewContract,
  onExport,
  initialSearch = '',
  initialStatus = '',
  initialCategory = '',
  onSearchChange,
  onStatusChange,
  onCategoryChange,
}: ContractRepositoryProps) {
  const [activeTab, setActiveTab] = useState<TabId>('active');
  // Local typed value for the search input (for immediate feedback before debounce fires)
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [showFilters, setShowFilters] = useState(initialStatus !== '' || initialCategory !== '');
  const [filterStatus, setFilterStatus] = useState<ContractStatus | ''>(initialStatus as ContractStatus | '');
  const [filterCategory, setFilterCategory] = useState<ContractCategory | ''>(initialCategory as ContractCategory | '');

  // When URL-based callbacks are provided, the server re-fetches with the filter
  // applied, so `contracts` already reflects the search/status/category filter.
  // Client-side filtering on top of that is still useful for tab-based narrowing
  // and for local sort — we just skip the redundant field-level re-filter when
  // the server handled it.
  const hasUrlCallbacks = Boolean(onSearchChange || onStatusChange || onCategoryChange);

  const handleSearchInputChange = (value: string) => {
    setSearchInput(value)
    if (onSearchChange) {
      onSearchChange(value)
    }
  }

  const handleStatusChange = (value: string) => {
    setFilterStatus(value as ContractStatus | '')
    if (onStatusChange) {
      onStatusChange(value)
    }
  }

  const handleCategoryChange = (value: string) => {
    setFilterCategory(value as ContractCategory | '')
    if (onCategoryChange) {
      onCategoryChange(value)
    }
  }

  const handleClearFilters = () => {
    setSearchInput('')
    setFilterStatus('')
    setFilterCategory('')
    if (onSearchChange) onSearchChange('')
    if (onStatusChange) onStatusChange('')
    if (onCategoryChange) onCategoryChange('')
  }

  const tabContracts = useMemo(() => {
    const set = activeTab === 'active' ? ACTIVE_STATUSES : activeTab === 'inactive' ? INACTIVE_STATUSES : DRAFT_STATUSES;
    return contracts.filter(c => set.includes(c.status));
  }, [contracts, activeTab]);

  const filtered = useMemo(() => {
    return tabContracts
      .filter(c => {
        // When URL callbacks are active, server already filtered by search/status/category,
        // so only apply client-side filtering when there are no URL callbacks (standalone usage).
        if (!hasUrlCallbacks) {
          const q = searchInput.toLowerCase();
          const matchSearch = !searchInput ||
            c.title.toLowerCase().includes(q) ||
            c.counterpartyName.toLowerCase().includes(q);
          const matchStatus = !filterStatus || c.status === filterStatus;
          const matchCategory = !filterCategory || c.category === filterCategory;
          if (!matchSearch || !matchStatus || !matchCategory) return false;
        }
        return true;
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
  }, [tabContracts, searchInput, sortField, sortDir, filterStatus, filterCategory, hasUrlCallbacks]);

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
            value={searchInput}
            onChange={e => handleSearchInputChange(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300"
            style={{ fontSize: '13px' }}
          />
          {searchInput && (
            <button onClick={() => handleSearchInputChange('')} className="absolute right-2 top-1/2 -translate-y-1/2">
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
          onClick={onExport}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
          style={{ fontSize: '13px' }}
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="bg-gray-50 border-b border-gray-200 px-6 py-3 flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-gray-600" style={{ fontSize: '12px', fontWeight: 500 }}>Status</label>
            <select
              value={filterStatus}
              onChange={e => handleStatusChange(e.target.value)}
              className="px-2.5 py-1.5 border border-gray-200 rounded-lg bg-white text-gray-700 outline-none"
              style={{ fontSize: '12.5px' }}
            >
              <option value="">All Statuses</option>
              {(Object.keys(STATUS_LABELS) as ContractStatus[]).map(s => (
                <option key={s} value={s}>{STATUS_LABELS[s]}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-gray-600" style={{ fontSize: '12px', fontWeight: 500 }}>Category</label>
            <select
              value={filterCategory}
              onChange={e => handleCategoryChange(e.target.value)}
              className="px-2.5 py-1.5 border border-gray-200 rounded-lg bg-white text-gray-700 outline-none"
              style={{ fontSize: '12.5px' }}
            >
              <option value="">All Categories</option>
              {(Object.keys(CATEGORY_LABELS) as ContractCategory[]).map(c => (
                <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
              ))}
            </select>
          </div>
          {(filterStatus || filterCategory) && (
            <button
              onClick={handleClearFilters}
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
                  {/* StatusBadge accepts mock ContractStatus strings; toDisplayStatus mapping is exhaustive */}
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
                    onClick={handleClearFilters}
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
