import { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';
import { ContractRepository } from './components/ContractRepository';
import { ContractDetail } from './components/ContractDetail';
import { TemplateLibrary } from './components/TemplateLibrary';
import { AIDrafting } from './components/AIDrafting';
import { RenewalCalendar } from './components/RenewalCalendar';
import { BulkUpload } from './components/BulkUpload';
import { TeamSettings } from './components/TeamSettings';
import { LawyerReview } from './components/LawyerReview';
import { Reports } from './components/Reports';

type ViewId =
  | 'dashboard'
  | 'contracts'
  | 'contract-detail'
  | 'templates'
  | 'drafting'
  | 'calendar'
  | 'lawyer'
  | 'reports'
  | 'team'
  | 'settings'
  | 'bulk-upload';

type SidebarViewId = 'dashboard' | 'contracts' | 'templates' | 'drafting' | 'calendar' | 'lawyer' | 'reports' | 'team' | 'settings';

const headerConfig: Record<ViewId, { title: string; subtitle?: string; showNew?: boolean; newLabel?: string }> = {
  dashboard: { title: 'Dashboard', subtitle: 'Acme Corp · Pro Plan', showNew: true, newLabel: 'New Contract' },
  contracts: { title: 'Contract Repository', subtitle: 'All your contracts in one place', showNew: true, newLabel: 'New Contract' },
  'contract-detail': { title: 'Contract Detail', showNew: false },
  templates: { title: 'Template Library', subtitle: '20 templates across 7 categories', showNew: false },
  drafting: { title: 'AI-Assisted Drafting', subtitle: 'Guided contract creation with AI', showNew: false },
  calendar: { title: 'Renewal Calendar', subtitle: 'Upcoming renewals and deadlines', showNew: false },
  lawyer: { title: 'Lawyer Review', subtitle: 'Get expert legal review', showNew: false },
  reports: { title: 'Reports & Analytics', subtitle: 'Portfolio insights and metrics', showNew: false },
  team: { title: 'Team & Settings', subtitle: 'Manage your workspace', showNew: true, newLabel: 'Invite Member' },
  settings: { title: 'Team & Settings', subtitle: 'Manage your workspace', showNew: true, newLabel: 'Invite Member' },
  'bulk-upload': { title: 'Import Contracts', subtitle: 'Bulk upload and AI extraction', showNew: false },
};

const NOTIFICATION_COUNT = 7;

export default function App() {
  const [view, setView] = useState<ViewId>('dashboard');
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const [draftingTemplateId, setDraftingTemplateId] = useState<string | undefined>(undefined);

  const sidebarView: SidebarViewId = (
    view === 'contract-detail' ? 'contracts' :
    view === 'bulk-upload' ? 'contracts' :
    view as SidebarViewId
  );

  const navigateTo = (newView: string, params?: { contractId?: string; templateId?: string }) => {
    if (newView === 'contracts') setView('contracts');
    else if (newView === 'contract-detail' && params?.contractId) {
      setSelectedContractId(params.contractId);
      setView('contract-detail');
    } else if (newView === 'drafting' && params?.templateId) {
      setDraftingTemplateId(params.templateId);
      setView('drafting');
    } else {
      setView(newView as ViewId);
    }
    window.scrollTo(0, 0);
  };

  const handleViewContract = (contractId: string) => {
    setSelectedContractId(contractId);
    setView('contract-detail');
  };

  const handleUseTemplate = (templateId: string) => {
    setDraftingTemplateId(templateId);
    setView('drafting');
  };

  const handleNewContract = () => {
    if (view === 'team' || view === 'settings') return;
    setView('drafting');
    setDraftingTemplateId(undefined);
  };

  const cfg = headerConfig[view];

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* Sidebar */}
      <Sidebar
        activeView={sidebarView}
        onNavigate={(v) => navigateTo(v)}
        notificationCount={NOTIFICATION_COUNT}
      />

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <Header
          title={cfg.title}
          subtitle={cfg.subtitle}
          notificationCount={NOTIFICATION_COUNT}
          showNewButton={cfg.showNew}
          newButtonLabel={cfg.newLabel}
          onNewContract={handleNewContract}
        />

        {/* Content */}
        <main className="flex-1 overflow-auto">
          {view === 'dashboard' && (
            <Dashboard
              onViewContract={handleViewContract}
              onNavigate={navigateTo}
            />
          )}

          {view === 'contracts' && (
            <ContractRepository
              onViewContract={handleViewContract}
              onNewContract={handleNewContract}
            />
          )}

          {view === 'contract-detail' && selectedContractId && (
            <ContractDetail
              contractId={selectedContractId}
              onBack={() => setView('contracts')}
              onNavigate={navigateTo}
            />
          )}

          {view === 'templates' && (
            <TemplateLibrary onUseTemplate={handleUseTemplate} />
          )}

          {view === 'drafting' && (
            <AIDrafting initialTemplateId={draftingTemplateId} />
          )}

          {view === 'calendar' && (
            <RenewalCalendar />
          )}

          {view === 'bulk-upload' && (
            <BulkUpload />
          )}

          {view === 'lawyer' && (
            <LawyerReview />
          )}

          {view === 'reports' && (
            <Reports />
          )}

          {(view === 'team' || view === 'settings') && (
            <TeamSettings />
          )}
        </main>
      </div>

      {/* Quick-access floating tab for bulk upload (shown in contracts view) */}
      {view === 'contracts' && (
        <button
          onClick={() => setView('bulk-upload')}
          className="fixed bottom-6 right-6 flex items-center gap-2 px-4 py-2.5 rounded-xl text-white shadow-lg transition-all hover:scale-105"
          style={{ backgroundColor: '#4f46e5', fontSize: '13.5px', fontWeight: 500, boxShadow: '0 4px 20px rgba(79,70,229,0.35)' }}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Import Contracts
        </button>
      )}
    </div>
  );
}
