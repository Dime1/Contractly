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

const urgencyConfig = {
  red: {
    bg: 'bg-red-50',
    border: 'border-red-200',
    iconBg: 'bg-red-100',
    icon: AlertCircle,
    iconColor: 'text-red-500',
    labelColor: 'text-red-600',
    dot: 'bg-red-500',
  },
  amber: {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    iconBg: 'bg-amber-100',
    icon: Clock,
    iconColor: 'text-amber-500',
    labelColor: 'text-amber-600',
    dot: 'bg-amber-500',
  },
  blue: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    iconBg: 'bg-blue-100',
    icon: Activity,
    iconColor: 'text-blue-500',
    labelColor: 'text-blue-600',
    dot: 'bg-blue-500',
  },
};

export function Dashboard({ data, onViewContract, onNavigate }: DashboardProps) {
  const [snoozed, setSnoozed] = useState<string[]>([]);

  const visibleItems = data.actionItems.filter(a => !snoozed.includes(a.id));
  const redItems = visibleItems.filter(a => a.urgency === 'red');
  const amberItems = visibleItems.filter(a => a.urgency === 'amber');
  const blueItems = visibleItems.filter(a => a.urgency === 'blue');
  const orderedItems = [...redItems, ...amberItems, ...blueItems];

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

  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-gray-900" style={{ fontSize: '20px', fontWeight: 700 }}>Needs Attention</h2>
          <p className="text-gray-500 mt-0.5" style={{ fontSize: '13.5px' }}>
            {orderedItems.length} item{orderedItems.length !== 1 ? 's' : ''} requiring your action · Updated just now
          </p>
        </div>
        <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors" style={{ fontSize: '13px' }}>
          <Filter className="w-3.5 h-3.5" />
          Filter
        </button>
      </div>

      {/* Summary tiles */}
      <div className="grid grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-white rounded-xl border border-gray-200 p-4" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <div className="flex items-start justify-between mb-3">
                <div className={`w-9 h-9 rounded-lg ${stat.iconBg} flex items-center justify-center`}>
                  <Icon className={`w-4.5 h-4.5 ${stat.iconColor}`} style={{ width: '18px', height: '18px' }} />
                </div>
                {stat.trendUp !== null && stat.trend !== null && (
                  <span className={`flex items-center gap-0.5 ${stat.trendUp ? 'text-emerald-600' : 'text-red-500'}`} style={{ fontSize: '11px', fontWeight: 500 }}>
                    <TrendingUp className="w-3 h-3" style={{ transform: stat.trendUp ? 'none' : 'scaleY(-1)' }} />
                    {stat.trend}
                  </span>
                )}
              </div>
              <div className="text-gray-900 mb-0.5" style={{ fontSize: '26px', fontWeight: 700, letterSpacing: '-0.5px' }}>{stat.value}</div>
              <div className="text-gray-500" style={{ fontSize: '12.5px', fontWeight: 500 }}>{stat.label}</div>
              <div className="text-gray-400 mt-0.5" style={{ fontSize: '11.5px' }}>{stat.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Action Items */}
      <div data-testid="priority-actions" className="bg-white rounded-xl border border-gray-200" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <h3 className="text-gray-900" style={{ fontSize: '14px', fontWeight: 600 }}>Priority Actions</h3>
            <div className="flex items-center gap-2">
              {redItems.length > 0 && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200" style={{ fontSize: '11px', fontWeight: 600 }}>
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                  {redItems.length} Critical
                </span>
              )}
              {amberItems.length > 0 && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-200" style={{ fontSize: '11px', fontWeight: 600 }}>
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  {amberItems.length} Attention
                </span>
              )}
              {blueItems.length > 0 && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-200" style={{ fontSize: '11px', fontWeight: 600 }}>
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                  {blueItems.length} Upcoming
                </span>
              )}
            </div>
          </div>
          <button onClick={() => onNavigate('contracts')} className="flex items-center gap-1 text-indigo-600 hover:text-indigo-700 transition-colors" style={{ fontSize: '12.5px', fontWeight: 500 }}>
            View all contracts <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="divide-y divide-gray-100">
          {orderedItems.map((item) => {
            const cfg = urgencyConfig[item.urgency];
            const Icon = cfg.icon;
            return (
              <div key={item.id} className={`px-5 py-4 hover:bg-gray-50/50 transition-colors`}>
                <div className="flex items-center gap-4">
                  {/* Urgency icon */}
                  <div className={`w-8 h-8 rounded-lg ${cfg.iconBg} flex items-center justify-center flex-shrink-0`}>
                    <Icon className={`w-4 h-4 ${cfg.iconColor}`} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className="text-gray-900 truncate" style={{ fontSize: '13.5px', fontWeight: 600 }}>{item.contractName}</span>
                      <StatusBadge status={item.status} size="sm" />
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-gray-500" style={{ fontSize: '12px' }}>{item.counterparty}</span>
                      <span className="text-gray-300">·</span>
                      <span className={`${cfg.labelColor} font-medium`} style={{ fontSize: '12px' }}>{item.urgencyLabel}</span>
                      <span className="text-gray-300">·</span>
                      <span className="text-gray-400" style={{ fontSize: '12px' }}>{item.urgencyText}</span>
                    </div>
                  </div>

                  {/* Due indicator */}
                  <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${cfg.bg} border ${cfg.border} flex-shrink-0`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`}></span>
                    <span className={`${cfg.labelColor} font-semibold whitespace-nowrap`} style={{ fontSize: '12px' }}>{item.dueText}</span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {item.actionType === 'notice_period' || item.actionType === 'expiring' ? (
                      <button
                        onClick={() => onViewContract(item.contractId)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-white transition-colors"
                        style={{ backgroundColor: '#4f46e5', fontSize: '12px', fontWeight: 500 }}
                      >
                        <RefreshCw className="w-3 h-3" />
                        Renew
                      </button>
                    ) : item.actionType === 'pending_signature' ? (
                      <button className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors" style={{ fontSize: '12px', fontWeight: 500 }}>
                        <Clock className="w-3 h-3" />
                        Chase
                      </button>
                    ) : (
                      <button className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors" style={{ fontSize: '12px', fontWeight: 500 }}>
                        <Eye className="w-3 h-3" />
                        View
                      </button>
                    )}
                    <button
                      onClick={() => onViewContract(item.contractId)}
                      className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 transition-colors"
                      title="View contract"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setSnoozed(prev => [...prev, item.id])}
                      className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:bg-gray-50 transition-colors"
                      title="Snooze"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {orderedItems.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mb-3">
                <Activity className="w-6 h-6 text-emerald-500" />
              </div>
              <p className="text-gray-700" style={{ fontSize: '14px', fontWeight: 600 }}>All caught up!</p>
              <p className="text-gray-400 mt-1" style={{ fontSize: '13px' }}>No items require your attention right now.</p>
            </div>
          )}
        </div>
      </div>

      {/* Recent contracts mini-table */}
      <div className="bg-white rounded-xl border border-gray-200" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-gray-900" style={{ fontSize: '14px', fontWeight: 600 }}>Recent Contracts</h3>
          <button onClick={() => onNavigate('contracts')} className="text-indigo-600 hover:text-indigo-700 transition-colors" style={{ fontSize: '12.5px', fontWeight: 500 }}>
            View all →
          </button>
        </div>
        <div className="divide-y divide-gray-100">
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
          {data.recentContracts.length === 0 && (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-gray-400" style={{ fontSize: '13px' }}>No contracts yet. Create your first one.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
