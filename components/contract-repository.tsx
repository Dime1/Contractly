'use client';

import { useState, useMemo } from 'react';
import { Search, Filter, ChevronDown, ChevronUp, ChevronRight, SlidersHorizontal, X, Eye, RefreshCw, Download, MoreHorizontal } from 'lucide-react';
import { mockContracts, ContractStatus, ContractCategory, formatCurrency, Contract } from '@/lib/mock-data';
import { StatusBadge } from '@/components/status-badge';

interface ContractRepositoryProps {
  onViewContract: (id: string) => void;
  onNewContract?: () => void;
}

type TabId = 'active' | 'inactive' | 'drafts';
type SortField = 'name' | 'counterparty' | 'value' | 'endDate' | 'status';
type SortDir = 'asc' | 'desc';

const activeStatuses: ContractStatus[] = ['active', 'expiring_soon', 'pending_signature', 'renewed'];
const inactiveStatuses: ContractStatus[] = ['expired', 'terminated', 'archived'];
const draftStatuses: ContractStatus[] = ['draft'];

const allCategories: ContractCategory[] = [
  'Commercial', 'Confidentiality & IP', 'Employment', 'Property & Premises',
  'Corporate & Governance', 'Finance', 'Dispute & Resolution'
];

export function ContractRepository({ onViewContract, onNewContract }: ContractRepositoryProps) {
  const [activeTab, setActiveTab] = useState<TabId>('active');
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [showFilters, setShowFilters] = useState(false);
  const [filterStatus, setFilterStatus] = useState<ContractStatus | ''>('');
  const [filterCategory, setFilterCategory] = useState<ContractCategory | ''>('');
  const [filterOwner, setFilterOwner] = useState('');

  const tabContracts = useMemo(() => {
    const statusSet = activeTab === 'active' ? activeStatuses : activeTab === 'inactive' ? inactiveStatuses : draftStatuses;
    return mockContracts.filter(c => statusSet.includes(c.status));
  }, [activeTab]);

  const filtered = useMemo(() => {
    return tabContracts.filter(c => {
      const matchSearch = !search ||
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.counterparty.toLowerCase().includes(search.toLowerCase());
      const matchStatus = !filterStatus || c.status === filterStatus;
      const matchCategory = !filterCategory || c.category === filterCategory;
      const matchOwner = !filterOwner || c.owner.toLowerCase().includes(filterOwner.toLowerCase());
      return matchSearch && matchStatus && matchCategory && matchOwner;
    }).sort((a, b) => {
      let av: string | number = '';
      let bv: string | number = '';
      if (sortField === 'name') { av = a.name; bv = b.name; }
      else if (sortField === 'counterparty') { av = a.counterparty; bv = b.counterparty; }
      else if (sortField === 'value') { av = a.value ?? 0; bv = b.value ?? 0; }
      else if (sortField === 'endDate') { av = a.endDate ?? '9999'; bv = b.endDate ?? '9999'; }
      else if (sortField === 'status') { av = a.status; bv = b.status; }
      const cmp = av < bv ? -1 : av > bv ? 1 : 0;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [tabContracts, search, sortField, sortDir, filterStatus, filterCategory, filterOwner]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ChevronDown className="w-3 h-3 text-gray-300" />;
    return sortDir === 'asc' ? <ChevronUp className="w-3 h-3 text-gray-500" /> : <ChevronDown className="w-3 h-3 text-gray-500" />;
  };

  const tabs: { id: TabId; label: string; count: number }[] = [
    { id: 'active', label: 'Active Contracts', count: mockContracts.filter(c => activeStatuses.includes(c.status)).length },
    { id: 'inactive', label: 'Inactive Contracts', count: mockContracts.filter(c => inactiveStatuses.includes(c.status)).length },
    { id: 'drafts', label: 'Drafts', count: mockContracts.filter(c => draftStatuses.includes(c.status)).length },
  ];

  const owners = [...new Set(mockContracts.map(c => c.owner))];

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
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${showFilters ? 'border-indigo-300 bg-indigo-50 text-indigo-600' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
          style={{ fontSize: '13px' }}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Filters
          {(filterStatus || filterCategory || filterOwner) && (
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
          )}
        </button>

        <div className="flex-1" />

        <span className="text-gray-400" style={{ fontSize: '12.5px' }}>{filtered.length} contracts</span>

        <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors" style={{ fontSize: '13px' }}>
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
              <option value="active">Active</option>
              <option value="expiring_soon">Expiring Soon</option>
              <option value="pending_signature">Pending Signature</option>
              <option value="renewed">Renewed</option>
              <option value="expired">Expired</option>
              <option value="terminated">Terminated</option>
              <option value="draft">Draft</option>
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
              {allCategories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-gray-600" style={{ fontSize: '12px', fontWeight: 500 }}>Owner</label>
            <select
              value={filterOwner}
              onChange={e => setFilterOwner(e.target.value)}
              className="px-2.5 py-1.5 border border-gray-200 rounded-lg bg-white text-gray-700 outline-none"
              style={{ fontSize: '12.5px' }}
            >
              <option value="">All</option>
              {owners.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          {(filterStatus || filterCategory || filterOwner) && (
            <button
              onClick={() => { setFilterStatus(''); setFilterCategory(''); setFilterOwner(''); }}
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
        <table className="w-full" style={{ minWidth: '900px' }}>
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/50">
              {[
                { label: 'Contract Name', field: 'name' as SortField },
                { label: 'Counterparty', field: 'counterparty' as SortField },
                { label: 'Category', field: null },
                { label: 'Status', field: 'status' as SortField },
                { label: 'Owner', field: null },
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
            {filtered.map((contract) => (
              <tr
                key={contract.id}
                className="hover:bg-gray-50/50 cursor-pointer transition-colors group"
                onClick={() => onViewContract(contract.id)}
              >
                <td className="px-4 py-3.5">
                  <div className="text-gray-900" style={{ fontSize: '13.5px', fontWeight: 500 }}>{contract.name}</div>
                </td>
                <td className="px-4 py-3.5">
                  <span className="text-gray-600" style={{ fontSize: '13px' }}>{contract.counterparty}</span>
                </td>
                <td className="px-4 py-3.5">
                  <span className="inline-flex px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 border border-gray-200" style={{ fontSize: '11px', fontWeight: 500 }}>
                    {contract.category}
                  </span>
                </td>
                <td className="px-4 py-3.5">
                  <StatusBadge status={contract.status} size="sm" />
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-1.5">
                    <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 flex-shrink-0" style={{ fontSize: '10px', fontWeight: 700 }}>
                      {contract.ownerInitials}
                    </div>
                    <span className="text-gray-600" style={{ fontSize: '12.5px' }}>{contract.owner}</span>
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <span className="text-gray-700" style={{ fontSize: '13px', fontWeight: 500 }}>{formatCurrency(contract.value)}</span>
                </td>
                <td className="px-4 py-3.5">
                  {contract.endDate ? (
                    <div>
                      <div className="text-gray-700" style={{ fontSize: '12.5px' }}>{contract.endDate}</div>
                      {contract.daysUntilExpiry !== null && contract.daysUntilExpiry <= 60 && (
                        <div className={`mt-0.5 ${contract.daysUntilExpiry <= 7 ? 'text-red-500' : 'text-amber-600'}`} style={{ fontSize: '11px', fontWeight: 500 }}>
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
                    <button className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600" onClick={e => { e.stopPropagation(); onViewContract(contract.id); }}>
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600" onClick={e => e.stopPropagation()}>
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-16 text-center">
                  <p className="text-gray-400" style={{ fontSize: '13.5px' }}>No contracts match your search or filters.</p>
                  <button onClick={() => { setSearch(''); setFilterStatus(''); setFilterCategory(''); setFilterOwner(''); }} className="mt-2 text-indigo-600 hover:underline" style={{ fontSize: '12.5px' }}>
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
