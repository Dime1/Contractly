import { Search, Bell, ChevronDown, Plus } from 'lucide-react';

interface HeaderProps {
  title: string;
  subtitle?: string;
  notificationCount: number;
  onNewContract?: () => void;
  showNewButton?: boolean;
  newButtonLabel?: string;
}

export function Header({ title, subtitle, notificationCount, onNewContract, showNewButton, newButtonLabel = 'New Contract' }: HeaderProps) {
  return (
    <header className="h-16 flex-shrink-0 bg-white border-b border-gray-200 flex items-center px-6 gap-4">
      {/* Title */}
      <div className="flex-1 min-w-0">
        <h1 className="text-gray-900 truncate" style={{ fontSize: '17px', fontWeight: 600 }}>{title}</h1>
        {subtitle && <p className="text-gray-400" style={{ fontSize: '12px' }}>{subtitle}</p>}
      </div>

      {/* Search */}
      <div className="relative w-64">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
        <input
          type="text"
          placeholder="Search contracts..."
          className="w-full pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 transition-all"
          style={{ fontSize: '13px' }}
        />
      </div>

      {/* Notification bell */}
      <button className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors">
        <Bell className="w-4.5 h-4.5 text-gray-500" style={{ width: '18px', height: '18px' }} />
        {notificationCount > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white rounded-full flex items-center justify-center" style={{ fontSize: '9px', fontWeight: 700 }}>
            {notificationCount > 9 ? '9+' : notificationCount}
          </span>
        )}
      </button>

      {/* Workspace switcher */}
      <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
        <div className="w-5 h-5 rounded bg-emerald-500 flex items-center justify-center text-white" style={{ fontSize: '10px', fontWeight: 700 }}>A</div>
        <span className="text-gray-700" style={{ fontSize: '13px', fontWeight: 500 }}>Acme Corp</span>
        <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
      </button>

      {/* New contract button */}
      {showNewButton && (
        <button
          onClick={onNewContract}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white transition-colors"
          style={{ backgroundColor: '#4f46e5', fontSize: '13.5px', fontWeight: 500 }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#4338ca')}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#4f46e5')}
        >
          <Plus className="w-4 h-4" />
          {newButtonLabel}
        </button>
      )}
    </header>
  );
}
