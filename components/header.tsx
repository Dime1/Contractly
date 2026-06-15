'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Search, Bell, ChevronDown, Plus } from 'lucide-react';

const PAGE_CONFIG: Record<string, { title: string; subtitle?: string; showNew?: boolean; newLabel?: string }> = {
  '/dashboard':  { title: 'Dashboard',            subtitle: 'Your contract overview',            showNew: true,  newLabel: 'New Contract' },
  '/contracts':  { title: 'Contract Repository',  subtitle: 'All your contracts in one place',   showNew: true,  newLabel: 'New Contract' },
  '/templates':  { title: 'Template Library',     subtitle: '20 templates across 7 categories',  showNew: false },
  '/drafting':   { title: 'AI-Assisted Drafting', subtitle: 'Guided contract creation with AI',  showNew: false },
  '/calendar':   { title: 'Renewal Calendar',     subtitle: 'Upcoming renewals and deadlines',   showNew: false },
  '/lawyer':     { title: 'Lawyer Review',        subtitle: 'Get expert legal review',           showNew: false },
  '/reports':    { title: 'Reports & Analytics',  subtitle: 'Portfolio insights and metrics',    showNew: false },
  '/team':       { title: 'Team & Settings',      subtitle: 'Manage your workspace',             showNew: true,  newLabel: 'Invite Member' },
  '/settings':   { title: 'Settings',             subtitle: 'Manage your workspace',             showNew: false },
};

interface HeaderProps {
  workspaceName: string;
  workspaceInitial: string;
}

export function Header({ workspaceName, workspaceInitial }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();

  const baseRoute = '/' + pathname.split('/')[1];
  const cfg = PAGE_CONFIG[baseRoute] ?? { title: 'Contractly', showNew: false };

  return (
    <header className="h-16 flex-shrink-0 bg-white border-b border-gray-200 flex items-center px-6 gap-4">
      <div className="flex-1 min-w-0">
        <h1 className="text-gray-900 truncate" style={{ fontSize: '17px', fontWeight: 600 }}>{cfg.title}</h1>
        {cfg.subtitle && <p className="text-gray-400" style={{ fontSize: '12px' }}>{cfg.subtitle}</p>}
      </div>

      <div className="relative w-64">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
        <input
          type="text"
          placeholder="Search contracts..."
          className="w-full pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 transition-all"
          style={{ fontSize: '13px' }}
        />
      </div>

      <button className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors">
        <Bell style={{ width: '18px', height: '18px' }} className="text-gray-500" />
      </button>

      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-200">
        <div className="w-5 h-5 rounded bg-emerald-500 flex items-center justify-center text-white" style={{ fontSize: '10px', fontWeight: 700 }}>
          {workspaceInitial}
        </div>
        <span className="text-gray-700" style={{ fontSize: '13px', fontWeight: 500 }}>{workspaceName}</span>
        <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
      </div>

      {cfg.showNew && (
        <button
          onClick={() => router.push('/contracts/new')}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white transition-colors hover:opacity-90"
          style={{ backgroundColor: '#4f46e5', fontSize: '13.5px', fontWeight: 500 }}
        >
          <Plus className="w-4 h-4" />
          {cfg.newLabel ?? 'New Contract'}
        </button>
      )}
    </header>
  );
}
