import {
  LayoutDashboard,
  FileText,
  BookOpen,
  PenLine,
  CalendarDays,
  Scale,
  BarChart3,
  Users,
  Settings,
  Bell,
  ChevronDown,
  MessageCircle,
  Zap,
} from 'lucide-react';

type ViewId =
  | 'dashboard'
  | 'contracts'
  | 'templates'
  | 'drafting'
  | 'calendar'
  | 'lawyer'
  | 'reports'
  | 'team'
  | 'settings';

interface SidebarProps {
  activeView: ViewId;
  onNavigate: (view: ViewId) => void;
  notificationCount: number;
}

const navItems: { id: ViewId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'contracts', label: 'Contracts', icon: FileText },
  { id: 'templates', label: 'Templates', icon: BookOpen },
  { id: 'drafting', label: 'AI Drafting', icon: PenLine },
  { id: 'calendar', label: 'Renewal Calendar', icon: CalendarDays },
  { id: 'lawyer', label: 'Lawyer Review', icon: Scale },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({ activeView, onNavigate, notificationCount }: SidebarProps) {
  return (
    <div className="w-60 flex-shrink-0 h-screen flex flex-col" style={{ backgroundColor: '#0f1629' }}>
      {/* Logo / Workspace */}
      <div className="px-4 py-5 border-b border-white/10">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center flex-shrink-0">
            <FileText className="w-4 h-4 text-white" />
          </div>
          <span className="text-white font-semibold tracking-tight" style={{ fontSize: '15px' }}>Contractly</span>
        </div>

        <button className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-white/5 transition-colors">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded bg-emerald-500 flex items-center justify-center text-white" style={{ fontSize: '10px', fontWeight: 600 }}>A</div>
            <span className="text-gray-300 truncate" style={{ fontSize: '13px' }}>Acme Corp</span>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        <ul className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <li key={item.id}>
                <button
                  onClick={() => onNavigate(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors text-left relative ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                  }`}
                  style={{ fontSize: '13.5px' }}
                >
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-gray-500'}`} />
                  <span>{item.label}</span>
                  {item.id === 'dashboard' && notificationCount > 0 && (
                    <span className="ml-auto bg-red-500 text-white rounded-full flex items-center justify-center font-semibold" style={{ fontSize: '10px', width: '18px', height: '18px', minWidth: '18px' }}>
                      {notificationCount}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom section */}
      <div className="px-3 py-4 border-t border-white/10 space-y-2">
        {/* WhatsApp integration indicator */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
          <MessageCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-emerald-300" style={{ fontSize: '11.5px', fontWeight: 600 }}>WhatsApp Alerts</p>
            <p className="text-emerald-500 truncate" style={{ fontSize: '10.5px' }}>Connected · +44 7700 900123</p>
          </div>
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0"></div>
        </div>

        {/* Upgrade nudge */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-500/10">
          <Zap className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
          <span className="text-indigo-300" style={{ fontSize: '11.5px' }}>Pro Plan · 18 of 25 contracts</span>
        </div>

        {/* User */}
        <div className="flex items-center gap-2.5 px-2 py-2">
          <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-white flex-shrink-0" style={{ fontSize: '11px', fontWeight: 600 }}>SC</div>
          <div className="flex-1 min-w-0">
            <p className="text-gray-200 truncate" style={{ fontSize: '12px', fontWeight: 500 }}>Sarah Chen</p>
            <p className="text-gray-500 truncate" style={{ fontSize: '11px' }}>Admin</p>
          </div>
          <Bell className="w-4 h-4 text-gray-500 flex-shrink-0 cursor-pointer hover:text-gray-300" />
        </div>
      </div>
    </div>
  );
}
