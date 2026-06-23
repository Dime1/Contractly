'use client';

import { BarChart3, TrendingUp, DollarSign, FileText, Clock, Download } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import type { ReportData } from '@/lib/contracts/report-query';
import type { ContractStatus, ContractCategory } from '@prisma/client';

const STATUS_LABELS: Record<ContractStatus, string> = {
  DRAFT: 'Draft',
  PENDING_SIGNATURE: 'Pending',
  ACTIVE: 'Active',
  INACTIVE_EXPIRED: 'Expired',
  INACTIVE_TERMINATED: 'Terminated',
  INACTIVE_SUPERSEDED: 'Superseded',
  ARCHIVED: 'Archived',
};

const STATUS_COLORS: Record<ContractStatus, string> = {
  DRAFT: '#9ca3af',
  PENDING_SIGNATURE: '#3b82f6',
  ACTIVE: '#10b981',
  INACTIVE_EXPIRED: '#ef4444',
  INACTIVE_TERMINATED: '#f59e0b',
  INACTIVE_SUPERSEDED: '#8b5cf6',
  ARCHIVED: '#6b7280',
};

const CATEGORY_LABELS: Record<ContractCategory, string> = {
  VENDOR_SUPPLIER: 'Vendor/Supplier',
  CLIENT_CUSTOMER: 'Client/Customer',
  DISTRIBUTION_RESELLER: 'Distribution',
  LOAN_FINANCING: 'Loan/Finance',
  EMPLOYMENT: 'Employment',
  CONTRACTOR_FREELANCER: 'Contractor',
  NDA: 'NDA',
  TERMINATION_SETTLEMENT: 'Settlement',
  LEASE_TENANCY: 'Lease/Tenancy',
  PARTNERSHIP_JV: 'Partnership',
  SHAREHOLDER_GOVERNANCE: 'Governance',
  OTHER: 'Other',
};

function formatNaira(kobo: number): string {
  return (kobo / 100).toLocaleString('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  });
}

export function Reports({ data }: { data: ReportData }) {
  const { byStatus, byCategory, monthly, totals } = data;

  const total = byStatus.reduce((s, r) => s + r.count, 0);

  const statusChartData = byStatus.map(r => ({
    name: STATUS_LABELS[r.status],
    value: r.count,
    color: STATUS_COLORS[r.status],
  }));

  const maxCategoryCount = Math.max(...byCategory.map(r => r.count), 1);

  const summaryStats = [
    {
      label: 'Total Contracts',
      value: String(total),
      sub: 'All time',
      icon: FileText,
      color: 'text-indigo-600',
      bg: 'bg-indigo-50',
    },
    {
      label: 'Active Contracts',
      value: String(totals.active),
      sub: 'Currently active',
      icon: BarChart3,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
    },
    {
      label: 'Expiring Soon',
      value: String(totals.expiringSoon),
      sub: 'Within 30 days',
      icon: Clock,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
    },
    {
      label: 'Active Portfolio Value',
      value: formatNaira(totals.totalValueKobo),
      sub: 'Active contracts',
      icon: DollarSign,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
    },
  ];

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-gray-900" style={{ fontSize: '20px', fontWeight: 700 }}>Reports & Analytics</h2>
          <p className="text-gray-500 mt-0.5" style={{ fontSize: '13.5px' }}>Contract portfolio insights and performance metrics.</p>
        </div>
        <button className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors" style={{ fontSize: '13px', fontWeight: 500 }}>
          <Download className="w-4 h-4" />
          Export Report
        </button>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-4 gap-4">
        {summaryStats.map(stat => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-white rounded-xl border border-gray-200 p-4" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center mb-3`}>
                <Icon className={`w-4.5 h-4.5 ${stat.color}`} style={{ width: '18px', height: '18px' }} />
              </div>
              <div className="text-gray-900 truncate" style={{ fontSize: '20px', fontWeight: 700 }}>{stat.value}</div>
              <div className="text-gray-500" style={{ fontSize: '12.5px', fontWeight: 500 }}>{stat.label}</div>
              <div className="text-gray-400" style={{ fontSize: '11.5px' }}>{stat.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-2 gap-4">
        {/* Monthly activity chart */}
        <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <h3 className="text-gray-900 mb-4" style={{ fontSize: '14px', fontWeight: 600 }}>Monthly Contract Activity</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart id="monthly-activity-chart" data={monthly} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '8px', border: '1px solid #e5e7eb', boxShadow: '0 4px 12px rgba(0,0,0,0.06)' }} />
              <Bar key="bar-created" dataKey="created" fill="#6366f1" radius={[3, 3, 0, 0]} name="Created" />
              <Bar key="bar-expired" dataKey="expired" fill="#f59e0b" radius={[3, 3, 0, 0]} name="Expired" />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-4 mt-2 justify-center">
            {[{ color: '#6366f1', label: 'Created' }, { color: '#f59e0b', label: 'Expired' }].map(item => (
              <div key={item.label} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: item.color }}></span>
                <span className="text-gray-500" style={{ fontSize: '11.5px' }}>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Status distribution pie */}
        <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <h3 className="text-gray-900 mb-4" style={{ fontSize: '14px', fontWeight: 600 }}>Contract Status Distribution</h3>
          {statusChartData.length > 0 ? (
            <div className="flex items-center gap-4">
              <PieChart width={160} height={160}>
                <Pie data={statusChartData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" strokeWidth={0}>
                  {statusChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
              <div className="flex-1 space-y-2">
                {statusChartData.map(item => (
                  <div key={item.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }}></span>
                      <span className="text-gray-600" style={{ fontSize: '12.5px' }}>{item.name}</span>
                    </div>
                    <span className="text-gray-800" style={{ fontSize: '12.5px', fontWeight: 600 }}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-gray-400 text-sm mt-8 text-center">No contract data yet.</p>
          )}
        </div>
      </div>

      {/* Category breakdown */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <h3 className="text-gray-900 mb-4" style={{ fontSize: '14px', fontWeight: 600 }}>Contracts by Category</h3>
          {byCategory.length > 0 ? (
            <div className="space-y-2.5">
              {byCategory.map(item => (
                <div key={item.category}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-gray-600" style={{ fontSize: '12.5px' }}>{CATEGORY_LABELS[item.category]}</span>
                    <span className="text-gray-800" style={{ fontSize: '12.5px', fontWeight: 600 }}>{item.count}</span>
                  </div>
                  <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${(item.count / maxCategoryCount) * 100}%` }}></div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400 text-sm mt-8 text-center">No category data yet.</p>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <h3 className="text-gray-900 mb-4" style={{ fontSize: '14px', fontWeight: 600 }}>Portfolio Summary</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-gray-100">
              <span className="text-gray-600" style={{ fontSize: '13px' }}>Active contracts</span>
              <span className="text-gray-900 font-semibold" style={{ fontSize: '13px' }}>{totals.active}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-gray-100">
              <span className="text-gray-600" style={{ fontSize: '13px' }}>Draft contracts</span>
              <span className="text-gray-900 font-semibold" style={{ fontSize: '13px' }}>{totals.draft}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-gray-100">
              <span className="text-gray-600" style={{ fontSize: '13px' }}>Expiring within 30 days</span>
              <span className={`font-semibold ${totals.expiringSoon > 0 ? 'text-amber-600' : 'text-gray-900'}`} style={{ fontSize: '13px' }}>{totals.expiringSoon}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-gray-600" style={{ fontSize: '13px' }}>Active portfolio value</span>
              <span className="text-emerald-600 font-semibold" style={{ fontSize: '13px' }}>{formatNaira(totals.totalValueKobo)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
