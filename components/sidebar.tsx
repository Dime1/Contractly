'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, FileText, BookOpen, PenLine,
  CalendarDays, Scale, BarChart3, Users, Settings,
  Bell, ChevronDown, Zap,
} from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
  soon?: boolean;
}

const navItems: NavItem[] = [
  { href: '/dashboard',     label: 'Dashboard',       icon: LayoutDashboard },
  { href: '/contracts',     label: 'Contracts',        icon: FileText },
  { href: '/templates',     label: 'Templates',        icon: BookOpen,      disabled: true, soon: true },
  { href: '/drafting',      label: 'AI Drafting',      icon: PenLine },
  { href: '/calendar',      label: 'Renewal Calendar', icon: CalendarDays },
  { href: '/lawyer',        label: 'Lawyer Review',    icon: Scale },
  { href: '/reports',       label: 'Reports',          icon: BarChart3,     disabled: true, soon: true },
  { href: '/settings/team', label: 'Team',             icon: Users },
  { href: '/settings',      label: 'Settings',         icon: Settings },
];

interface SidebarProps {
  workspaceName: string;
  workspaceInitial: string;
  userName: string;
  userInitials: string;
  userEmail: string;
}

export function Sidebar({ workspaceName, workspaceInitial, userName, userInitials }: SidebarProps) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === href : pathname.startsWith(href);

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
        <div className="flex items-center justify-between px-2.5 py-2 rounded-lg">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded bg-emerald-500 flex items-center justify-center text-white" style={{ fontSize: '10px', fontWeight: 600 }}>
              {workspaceInitial}
            </div>
            <span className="text-gray-300 truncate" style={{ fontSize: '13px' }}>{workspaceName}</span>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        <ul className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            if (item.disabled) {
              return (
                <li key={item.href}>
                  <span
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left relative opacity-40 cursor-default"
                    style={{ fontSize: '13.5px' }}
                  >
                    <Icon className="w-4 h-4 flex-shrink-0 text-gray-500" />
                    <span className="flex-1">{item.label}</span>
                    {item.soon && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/10 text-gray-400 leading-none">
                        Soon
                      </span>
                    )}
                  </span>
                </li>
              );
            }

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors text-left relative ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                  }`}
                  style={{ fontSize: '13.5px' }}
                >
                  <Icon className={`w-4 h-4 flex-shrink-0 ${active ? 'text-white' : 'text-gray-500'}`} />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom */}
      <div className="px-3 py-4 border-t border-white/10 space-y-2">
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-500/10">
          <Zap className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
          <span className="text-indigo-300" style={{ fontSize: '11.5px' }}>Pro Plan</span>
        </div>
        <div className="flex items-center gap-2.5 px-2 py-2">
          <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-white flex-shrink-0" style={{ fontSize: '11px', fontWeight: 600 }}>
            {userInitials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-gray-200 truncate" style={{ fontSize: '12px', fontWeight: 500 }}>{userName}</p>
          </div>
          <Bell className="w-4 h-4 text-gray-500 flex-shrink-0 cursor-pointer hover:text-gray-300" />
        </div>
      </div>
    </div>
  );
}
