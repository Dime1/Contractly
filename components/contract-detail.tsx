'use client';

import { useState } from 'react';
import { ArrowLeft, Download, RefreshCw, XCircle, Share, ExternalLink, Calendar, User, Tag, Clock, DollarSign, AlertTriangle, CheckCircle, FileText, MessageSquare, Shield, GitBranch, ChevronRight, Plus } from 'lucide-react';
import { mockContracts, formatCurrency, statusConfig } from '@/lib/mock-data';
import { StatusBadge } from '@/components/status-badge';

interface ContractDetailProps {
  contractId: string;
  onBack: () => void;
  onNavigate: (view: string) => void;
}

type TabId = 'overview' | 'document' | 'timeline' | 'obligations' | 'signatures';

const tabs: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'document', label: 'Document' },
  { id: 'timeline', label: 'Negotiation History' },
  { id: 'obligations', label: 'Obligations' },
  { id: 'signatures', label: 'Signatures & Audit' },
];

const mockObligations = [
  { id: 'o1', title: 'Quarterly Performance Report', description: 'Submit quarterly performance metrics to counterparty', dueDate: '2026-06-25', status: 'upcoming', priority: 'high' },
  { id: 'o2', title: 'Insurance Certificate Renewal', description: 'Provide updated professional indemnity insurance certificate', dueDate: '2026-07-01', status: 'upcoming', priority: 'medium' },
  { id: 'o3', title: 'Annual Rate Review', description: 'Initiate rate review discussion as per Clause 8.2', dueDate: '2026-08-15', status: 'future', priority: 'low' },
  { id: 'o4', title: 'Audit Right Notification', description: 'Counter-party may request audit within this window', dueDate: '2026-09-30', status: 'future', priority: 'medium' },
  { id: 'o5', title: 'Q1 Report Submission', description: 'Quarterly report submitted and acknowledged', dueDate: '2026-03-31', status: 'completed', priority: 'high' },
];

const mockAuditTrail = [
  { id: 'au1', action: 'Contract created', user: 'Sarah Chen', date: '2026-06-01', icon: FileText, color: 'text-indigo-500', bg: 'bg-indigo-50' },
  { id: 'au2', action: 'Sent for internal review', user: 'Sarah Chen', date: '2026-06-03', icon: Share, color: 'text-blue-500', bg: 'bg-blue-50' },
  { id: 'au3', action: 'Reviewed & approved by Legal', user: 'Emily Rodriguez', date: '2026-06-05', icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-50' },
  { id: 'au4', action: 'Sent to counterparty via DocuSign', user: 'James Morrison', date: '2026-06-06', icon: ExternalLink, color: 'text-purple-500', bg: 'bg-purple-50' },
  { id: 'au5', action: 'Viewed by counterparty', user: 'External', date: '2026-06-08', icon: ExternalLink, color: 'text-gray-400', bg: 'bg-gray-50' },
];

export function ContractDetail({ contractId, onBack, onNavigate }: ContractDetailProps) {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const contract = mockContracts.find(c => c.id === contractId);

  if (!contract) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-400">Contract not found.</p>
      </div>
    );
  }

  const cfg = statusConfig[contract.status];

  return (
    <div className="flex h-full">
      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-auto">
        {/* Back + breadcrumb */}
        <div className="px-6 py-4 bg-white border-b border-gray-200 flex items-center gap-2">
          <button onClick={onBack} className="flex items-center gap-1.5 text-gray-500 hover:text-gray-700 transition-colors" style={{ fontSize: '13px' }}>
            <ArrowLeft className="w-4 h-4" />
            Contracts
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-gray-300" />
          <span className="text-gray-700 truncate" style={{ fontSize: '13px' }}>{contract.name}</span>
        </div>

        {/* Contract header */}
        <div className="px-6 py-5 bg-white border-b border-gray-200">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-2">
                <StatusBadge status={contract.status} />
                <span className="text-gray-400" style={{ fontSize: '12px' }}>{contract.category}</span>
              </div>
              <h2 className="text-gray-900 mb-3" style={{ fontSize: '22px', fontWeight: 700, letterSpacing: '-0.3px' }}>{contract.name}</h2>

              {/* Key metadata row */}
              <div className="flex items-center gap-5 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>{contract.counterparty}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>Owner: <strong>{contract.owner}</strong></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>
                    {contract.startDate} → {contract.endDate ?? 'Open-ended'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>{formatCurrency(contract.value)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>
                    {contract.renewalType === 'auto' ? 'Auto-renews' : contract.renewalType === 'manual' ? 'Manual renewal' : 'No renewal'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>
                    {contract.noticePeriod > 0 ? `${contract.noticePeriod}-day notice period` : 'No notice period'}
                  </span>
                </div>
              </div>
            </div>

            {/* Notice period alert */}
            {contract.noticePeriodDeadlineDays !== undefined && contract.noticePeriodDeadlineDays <= 7 && (
              <div className="flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200">
                <AlertTriangle className="w-4 h-4 text-red-500" />
                <div>
                  <p className="text-red-700" style={{ fontSize: '12px', fontWeight: 600 }}>Notice deadline in {contract.noticePeriodDeadlineDays} days</p>
                  <p className="text-red-500" style={{ fontSize: '11px' }}>Action required today</p>
                </div>
              </div>
            )}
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
              {/* Description */}
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h4 className="text-gray-900 mb-3" style={{ fontSize: '14px', fontWeight: 600 }}>Description</h4>
                <p className="text-gray-600" style={{ fontSize: '13.5px', lineHeight: '1.6' }}>{contract.description}</p>
              </div>

              {/* Key Terms */}
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h4 className="text-gray-900 mb-4" style={{ fontSize: '14px', fontWeight: 600 }}>Key Terms</h4>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { label: 'Contract Value', value: formatCurrency(contract.value) },
                    { label: 'Effective Date', value: contract.startDate },
                    { label: 'End Date', value: contract.endDate ?? 'Open-ended' },
                    { label: 'Notice Period', value: contract.noticePeriod > 0 ? `${contract.noticePeriod} days` : 'N/A' },
                    { label: 'Renewal Type', value: contract.renewalType === 'auto' ? 'Automatic' : contract.renewalType === 'manual' ? 'Manual' : 'None' },
                    { label: 'Category', value: contract.category },
                    { label: 'Counterparty', value: contract.counterparty },
                    { label: 'Owner', value: contract.owner },
                  ].map(item => (
                    <div key={item.label} className="flex flex-col gap-0.5">
                      <span className="text-gray-400" style={{ fontSize: '11.5px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{item.label}</span>
                      <span className="text-gray-800" style={{ fontSize: '13.5px', fontWeight: 500 }}>{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Lifecycle / Version history */}
              {contract.versions && contract.versions.length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <h4 className="text-gray-900 mb-4" style={{ fontSize: '14px', fontWeight: 600 }}>Lifecycle Timeline</h4>
                  <div className="relative">
                    <div className="absolute left-3.5 top-0 bottom-0 w-px bg-gray-200"></div>
                    <div className="space-y-4">
                      {contract.versions.map((v, idx) => (
                        <div key={idx} className="flex items-start gap-4 pl-1">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 z-10 border-2 ${
                            v.type === 'original' ? 'bg-indigo-600 border-indigo-600' :
                            v.type === 'renewal' ? 'bg-emerald-500 border-emerald-500' :
                            v.type === 'amendment' ? 'bg-amber-500 border-amber-500' :
                            'bg-gray-400 border-gray-400'
                          }`}>
                            <GitBranch className="w-3 h-3 text-white" />
                          </div>
                          <div className="flex-1 pb-4">
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className="text-gray-900" style={{ fontSize: '13.5px', fontWeight: 600 }}>{v.version}</span>
                              <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                                v.type === 'original' ? 'bg-indigo-50 text-indigo-600' :
                                v.type === 'renewal' ? 'bg-emerald-50 text-emerald-600' :
                                v.type === 'amendment' ? 'bg-amber-50 text-amber-600' :
                                'bg-gray-100 text-gray-500'
                              }`} style={{ fontSize: '10.5px' }}>
                                {v.type.charAt(0).toUpperCase() + v.type.slice(1)}
                              </span>
                            </div>
                            <p className="text-gray-500" style={{ fontSize: '12.5px' }}>{v.note}</p>
                            <p className="text-gray-400 mt-0.5" style={{ fontSize: '11.5px' }}>{v.date}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'document' && (
            <div className="bg-white rounded-xl border border-gray-200 h-96 flex flex-col items-center justify-center gap-3">
              <div className="w-16 h-16 rounded-xl bg-indigo-50 flex items-center justify-center">
                <FileText className="w-8 h-8 text-indigo-400" />
              </div>
              <p className="text-gray-700" style={{ fontSize: '14px', fontWeight: 600 }}>Contract Document</p>
              <p className="text-gray-400" style={{ fontSize: '13px' }}>{contract.name}.pdf · 2.4 MB</p>
              <button className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors" style={{ fontSize: '13px' }}>
                <Download className="w-4 h-4" />
                Download PDF
              </button>
            </div>
          )}

          {activeTab === 'timeline' && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h4 className="text-gray-900 mb-5" style={{ fontSize: '14px', fontWeight: 600 }}>Negotiation & Activity History</h4>
              <div className="relative">
                <div className="absolute left-3.5 top-0 bottom-0 w-px bg-gray-100"></div>
                <div className="space-y-4">
                  {mockAuditTrail.map((entry) => {
                    const Icon = entry.icon;
                    return (
                      <div key={entry.id} className="flex items-start gap-4 pl-1">
                        <div className={`w-7 h-7 rounded-full ${entry.bg} flex items-center justify-center flex-shrink-0 z-10`}>
                          <Icon className={`w-3.5 h-3.5 ${entry.color}`} />
                        </div>
                        <div className="flex-1 pb-3">
                          <div className="flex items-center gap-2">
                            <span className="text-gray-800" style={{ fontSize: '13px', fontWeight: 500 }}>{entry.action}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-gray-400" style={{ fontSize: '12px' }}>{entry.user}</span>
                            <span className="text-gray-200">·</span>
                            <span className="text-gray-400" style={{ fontSize: '12px' }}>{entry.date}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'obligations' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-gray-900" style={{ fontSize: '14px', fontWeight: 600 }}>Contract Obligations</h4>
                <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors" style={{ fontSize: '13px' }}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Obligation
                </button>
              </div>
              {mockObligations.map(ob => (
                <div key={ob.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    ob.status === 'completed' ? 'bg-emerald-50' : ob.priority === 'high' ? 'bg-red-50' : ob.priority === 'medium' ? 'bg-amber-50' : 'bg-blue-50'
                  }`}>
                    {ob.status === 'completed' ? (
                      <CheckCircle className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Clock className={`w-4 h-4 ${ob.priority === 'high' ? 'text-red-500' : ob.priority === 'medium' ? 'text-amber-500' : 'text-blue-500'}`} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-gray-900" style={{ fontSize: '13.5px', fontWeight: 500 }}>{ob.title}</span>
                      {ob.priority === 'high' && <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-200" style={{ fontSize: '10.5px', fontWeight: 600 }}>High</span>}
                    </div>
                    <p className="text-gray-400 mt-0.5" style={{ fontSize: '12px' }}>{ob.description}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className={`${ob.status === 'completed' ? 'text-emerald-600' : 'text-gray-600'}`} style={{ fontSize: '12.5px', fontWeight: 500 }}>
                      {ob.status === 'completed' ? '✓ Completed' : ob.dueDate}
                    </div>
                    {ob.status !== 'completed' && (
                      <div className="text-gray-400" style={{ fontSize: '11.5px' }}>Due date</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'signatures' && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h4 className="text-gray-900 mb-5" style={{ fontSize: '14px', fontWeight: 600 }}>Signature Status & Audit Trail</h4>
              <div className="space-y-3 mb-6">
                {[
                  { party: contract.owner, role: 'Internal Signatory', status: 'signed', date: '2022-06-28' },
                  { party: contract.counterparty, role: 'Counterparty', status: contract.status === 'pending_signature' ? 'pending' : 'signed', date: contract.status === 'pending_signature' ? null : '2022-06-30' },
                ].map((sig, i) => (
                  <div key={i} className="flex items-center gap-4 p-4 rounded-lg border border-gray-100 bg-gray-50/50">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white flex-shrink-0 ${sig.status === 'signed' ? 'bg-emerald-500' : 'bg-gray-300'}`} style={{ fontSize: '11px', fontWeight: 700 }}>
                      {sig.status === 'signed' ? '✓' : '?'}
                    </div>
                    <div className="flex-1">
                      <div className="text-gray-900" style={{ fontSize: '13.5px', fontWeight: 500 }}>{sig.party}</div>
                      <div className="text-gray-400" style={{ fontSize: '12px' }}>{sig.role}</div>
                    </div>
                    <div className="text-right">
                      <span className={`px-2 py-0.5 rounded-md border ${sig.status === 'signed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`} style={{ fontSize: '11.5px', fontWeight: 500 }}>
                        {sig.status === 'signed' ? `Signed ${sig.date}` : 'Awaiting signature'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-gray-100 pt-4">
                <p className="text-gray-500 mb-3" style={{ fontSize: '12.5px', fontWeight: 600 }}>Audit Trail</p>
                <div className="space-y-2">
                  {mockAuditTrail.slice(0, 4).map(entry => {
                    const Icon = entry.icon;
                    return (
                      <div key={entry.id} className="flex items-center gap-3 text-gray-500" style={{ fontSize: '12px' }}>
                        <Icon className={`w-3.5 h-3.5 ${entry.color}`} />
                        <span>{entry.action}</span>
                        <span className="text-gray-300">·</span>
                        <span>{entry.user}</span>
                        <span className="text-gray-300">·</span>
                        <span>{entry.date}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sidebar actions */}
      <div className="w-64 flex-shrink-0 border-l border-gray-200 bg-gray-50/50 p-4 space-y-3">
        <p className="text-gray-500" style={{ fontSize: '11.5px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Quick Actions</p>

        <button className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-white transition-colors" style={{ backgroundColor: '#4f46e5', fontSize: '13px', fontWeight: 500 }}
          onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#4338ca')}
          onMouseLeave={e => (e.currentTarget.style.backgroundColor = '#4f46e5')}>
          <RefreshCw className="w-4 h-4" />
          Start Renewal
        </button>

        <button className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 transition-colors" style={{ fontSize: '13px', fontWeight: 500 }}>
          <XCircle className="w-4 h-4 text-gray-400" />
          Mark as Not Renewing
        </button>

        <button className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 transition-colors" style={{ fontSize: '13px', fontWeight: 500 }}>
          <Share className="w-4 h-4 text-gray-400" />
          Send for Review
        </button>

        <button className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 transition-colors" style={{ fontSize: '13px', fontWeight: 500 }}>
          <Download className="w-4 h-4 text-gray-400" />
          Download
        </button>

        <div className="border-t border-gray-200 pt-3 space-y-3">
          <p className="text-gray-500" style={{ fontSize: '11.5px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Contract Info</p>
          {[
            { label: 'Status', value: statusConfig[contract.status].label },
            { label: 'Value', value: formatCurrency(contract.value) },
            { label: 'Renewal', value: contract.renewalType === 'auto' ? 'Auto' : contract.renewalType === 'manual' ? 'Manual' : 'None' },
            { label: 'Notice Period', value: `${contract.noticePeriod}d` },
          ].map(item => (
            <div key={item.label} className="flex items-center justify-between">
              <span className="text-gray-400" style={{ fontSize: '12px' }}>{item.label}</span>
              <span className="text-gray-700" style={{ fontSize: '12px', fontWeight: 500 }}>{item.value}</span>
            </div>
          ))}
        </div>

        <div className="border-t border-gray-200 pt-3">
          <p className="text-gray-500 mb-2" style={{ fontSize: '11.5px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Related</p>
          <button onClick={() => onNavigate('lawyer')} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors" style={{ fontSize: '12.5px' }}>
            <Shield className="w-4 h-4" />
            Request Lawyer Review
          </button>
        </div>
      </div>
    </div>
  );
}
