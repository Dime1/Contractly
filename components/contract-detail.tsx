'use client';

import { useState, useActionState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Download, RefreshCw, Calendar, User,
  Clock, DollarSign, FileText, ArrowRight, ChevronRight, Upload
} from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import { ContractStatusPanel } from '@/components/contract-status-panel';
import type { ContractDetailData } from '@/lib/contracts/queries';
import type { ContractStatus as MockContractStatus } from '@/lib/mock-data';
import { attachContractFile } from '@/lib/contracts/file-actions';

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

const counterpartyRoleLabels: Record<string, string> = {
  CLIENT: 'Client',
  VENDOR: 'Vendor',
  EMPLOYEE: 'Employee',
  CONTRACTOR: 'Contractor',
  LANDLORD: 'Landlord',
  PARTNER: 'Partner',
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
    INACTIVE_SUPERSEDED: 'superseded',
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
  const [uploadState, uploadAction, uploadPending] = useActionState(attachContractFile, null)
  const hasUploaded = useRef(false)

  useEffect(() => {
    if (!hasUploaded.current) { hasUploaded.current = true; return }
    if (uploadState === null) router.refresh()
  }, [uploadState])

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
            aria-label="Back to contracts"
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
                    { label: 'Counterparty Role', value: counterpartyRoleLabels[contract.counterparty.role] ?? contract.counterparty.role },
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
            <div className="bg-white rounded-xl border border-gray-200 p-6 flex flex-col items-center justify-center gap-4 min-h-64">
              <div className="w-16 h-16 rounded-xl bg-indigo-50 flex items-center justify-center">
                <FileText className="w-8 h-8 text-indigo-400" />
              </div>
              <p className="text-gray-700" style={{ fontSize: '14px', fontWeight: 600 }}>Contract Document</p>

              {contract.fileUrl && (
                <a
                  href={contract.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
                  style={{ fontSize: '13px' }}
                >
                  <Download className="w-4 h-4" />
                  Download
                </a>
              )}

              <form action={uploadAction} className="flex flex-col items-center gap-2">
                <input type="hidden" name="contract_id" value={contract.id} />
                <label
                  htmlFor="detail-file-input"
                  className="flex items-center gap-2 px-4 py-2 rounded-lg border border-dashed border-gray-300 text-gray-500 hover:border-blue-400 hover:text-blue-600 cursor-pointer transition-colors"
                  style={{ fontSize: '13px' }}
                >
                  <Upload className="w-4 h-4" />
                  {contract.fileUrl ? 'Replace document' : 'Upload document'}
                </label>
                <input
                  id="detail-file-input"
                  name="contract_file"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="sr-only"
                  onChange={(e) => e.target.form?.requestSubmit()}
                />
                {uploadPending && (
                  <p className="text-blue-500" style={{ fontSize: '12px' }}>Uploading…</p>
                )}
                {uploadState?.error && (
                  <p className="text-red-500" style={{ fontSize: '12px' }}>{uploadState.error}</p>
                )}
              </form>

              {!contract.fileUrl && !uploadPending && (
                <p className="text-gray-400" style={{ fontSize: '13px' }}>PDF, DOC, or DOCX — max 10 MB</p>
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
              <p className="text-gray-700 font-medium" style={{ fontSize: '14px' }}>Signature controls are in the sidebar panel</p>
              <p className="text-gray-500 text-center" style={{ fontSize: '13px' }}>
                Use the <strong>Signature</strong> panel on the right to send this contract for e-signature,
                track signing status, and download the signed document.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Sidebar */}
      <div className="w-64 flex-shrink-0 border-l border-gray-200 bg-gray-50/50 p-4 space-y-3">
        <p className="text-gray-500" style={{ fontSize: '11.5px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Contract Info</p>
        {[
          { label: 'Status', value: prismaStatusLabels[contract.status] ?? contract.status },
          { label: 'Value', value: formatKobo(contract.contractValueKobo) },
          { label: 'Renewal', value: renewalTypeLabels[contract.renewalType] ?? contract.renewalType },
          { label: 'Notice Period', value: contract.noticePeriodDays > 0 ? `${contract.noticePeriodDays}d` : 'N/A' },
        ].map(item => (
          <div key={item.label} className="flex items-center justify-between">
            <span className="text-gray-400" style={{ fontSize: '12px' }}>{item.label}</span>
            <span className="text-gray-700" style={{ fontSize: '12px', fontWeight: 500 }}>{item.value}</span>
          </div>
        ))}

        {contract.renewedFrom && (
          <div className="flex items-center justify-between py-1">
            <span className="text-gray-400" style={{ fontSize: '12px' }}>Renewed From</span>
            <Link href={`/contracts/${contract.renewedFrom.id}`} className="text-indigo-600 text-xs hover:underline truncate max-w-[120px]">
              {contract.renewedFrom.title}
            </Link>
          </div>
        )}

        <div className="flex items-center justify-between py-1">
          <span className="text-gray-400" style={{ fontSize: '12px' }}>Counterparty</span>
          <Link
            href={`/counterparties/${contract.counterparty.id}`}
            className="text-indigo-600 hover:underline text-xs truncate max-w-[140px]"
            style={{}}
          >
            {contract.counterparty.name}
          </Link>
        </div>

        <div className="flex items-start justify-between">
          <span className="text-gray-400" style={{ fontSize: '12px' }}>Legal Approval</span>
          <div className="text-right">
            {contract.legalApprovalStatus === 'APPROVED' ? (
              <>
                <span className="text-green-600" style={{ fontSize: '12px', fontWeight: 500 }}>Approved</span>
                {contract.legalApprovedAt && (
                  <p className="text-gray-400" style={{ fontSize: '11px' }}>
                    {new Date(contract.legalApprovedAt).toLocaleDateString('en-NG', {
                      year: 'numeric', month: 'short', day: 'numeric',
                      timeZone: 'Africa/Lagos',
                    })}
                  </p>
                )}
              </>
            ) : contract.legalApprovalStatus === 'PENDING' ? (
              <span className="text-gray-700" style={{ fontSize: '12px', fontWeight: 500 }}>Pending</span>
            ) : (
              <span className="text-gray-700" style={{ fontSize: '12px', fontWeight: 500 }}>Not Required</span>
            )}
          </div>
        </div>

        <ContractStatusPanel
          key={contract.id}
          contractId={contract.id}
          currentStatus={contract.status}
        />
      </div>
    </div>
  );
}
