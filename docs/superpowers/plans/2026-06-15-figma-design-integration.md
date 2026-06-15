# Figma Design Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the Figma Make export in `src/` into the Next.js App Router project so the app uses the production-quality design system instead of the bare-bones placeholder UI.

**Architecture:** The Figma export is a React SPA with state-based routing. We extract the components, convert them to Next.js Client/Server Components, wire navigation to URL-based routes, replace mock data imports with a shared `lib/mock-data.ts`, and rebuild the dashboard layout shell around `Sidebar` + `Header`. Future-milestone components (AI Drafting, Templates, etc.) are copied but not wired to routes.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind CSS v4, shadcn/ui (Radix UI primitives), lucide-react, `next/navigation` (`useRouter`, `usePathname`, `Link`)

---

## File Map

### New files — UI primitives (copied from `src/app/components/ui/`)
All 27 files land in `components/ui/`. Internal imports stay as `./utils` — no changes needed.

### New files — shared utilities
- `components/ui/utils.ts` — `cn()` helper (clsx + tailwind-merge)
- `components/ui/image-with-fallback.tsx` — from `src/app/components/figma/`

### New files — shared data
- `lib/mock-data.ts` — adapted from `src/app/components/mockData.ts`; currency changed to ₦

### New files — reusable components
- `components/status-badge.tsx` — Server Component, no changes except import path
- `components/sidebar.tsx` — Client Component; `onNavigate` → `<Link>`, active state via `usePathname()`
- `components/header.tsx` — Client Component; title map via `usePathname()`, workspace name via prop

### New files — page components (MVP-1, wired up)
- `components/dashboard.tsx` — Client Component
- `components/contract-repository.tsx` — Client Component
- `components/contract-detail.tsx` — Client Component
- `components/renewal-calendar.tsx` — Client Component
- `components/team-settings.tsx` — Client Component

### New files — page components (future milestones, copied but NOT wired to routes)
- `components/ai-drafting.tsx`
- `components/template-library.tsx`
- `components/bulk-upload.tsx`
- `components/lawyer-review.tsx`
- `components/reports.tsx`

### Modified files
- `app/globals.css` — replace minimal vars with full shadcn theme token set
- `app/(dashboard)/layout.tsx` — replace bare nav with Sidebar + Header shell
- `app/(dashboard)/dashboard/page.tsx` — render `<Dashboard>` component

### New pages
- `app/(dashboard)/contracts/page.tsx`
- `app/(dashboard)/contracts/[id]/page.tsx`
- `app/(dashboard)/calendar/page.tsx`
- `app/(dashboard)/team/page.tsx`

---

## Task 1: Merge theme CSS into globals.css

**Files:**
- Modify: `app/globals.css`

- [ ] **Step 1: Replace globals.css with the full shadcn token set**

The Figma theme (from `src/styles/theme.css`) defines all design tokens. Replace the placeholder globals with the merged version. Keep the `@import "tailwindcss"` line and the Geist font variables from the current file.

```css
@import "tailwindcss";

:root {
  --font-size: 16px;
  --background: #ffffff;
  --foreground: oklch(0.145 0 0);
  --card: #ffffff;
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);
  --primary: #030213;
  --primary-foreground: oklch(1 0 0);
  --secondary: oklch(0.95 0.0058 264.53);
  --secondary-foreground: #030213;
  --muted: #ececf0;
  --muted-foreground: #717182;
  --accent: #e9ebef;
  --accent-foreground: #030213;
  --destructive: #d4183d;
  --destructive-foreground: #ffffff;
  --border: rgba(0, 0, 0, 0.1);
  --input: transparent;
  --input-background: #f3f3f5;
  --switch-background: #cbced4;
  --font-weight-medium: 500;
  --font-weight-normal: 400;
  --ring: oklch(0.708 0 0);
  --chart-1: oklch(0.646 0.222 41.116);
  --chart-2: oklch(0.6 0.118 184.704);
  --chart-3: oklch(0.398 0.07 227.392);
  --chart-4: oklch(0.828 0.189 84.429);
  --chart-5: oklch(0.769 0.188 70.08);
  --radius: 0.625rem;
  --sidebar: oklch(0.985 0 0);
  --sidebar-foreground: oklch(0.145 0 0);
  --sidebar-primary: #030213;
  --sidebar-primary-foreground: oklch(0.985 0 0);
  --sidebar-accent: oklch(0.97 0 0);
  --sidebar-accent-foreground: oklch(0.205 0 0);
  --sidebar-border: oklch(0.922 0 0);
  --sidebar-ring: oklch(0.708 0 0);
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-input-background: var(--input-background);
  --color-switch-background: var(--switch-background);
  --color-ring: var(--ring);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
    font-family: Arial, Helvetica, sans-serif;
  }
  h1 { font-size: var(--text-2xl); font-weight: var(--font-weight-medium); line-height: 1.5; }
  h2 { font-size: var(--text-xl);  font-weight: var(--font-weight-medium); line-height: 1.5; }
  h3 { font-size: var(--text-lg);  font-weight: var(--font-weight-medium); line-height: 1.5; }
  h4 { font-size: var(--text-base); font-weight: var(--font-weight-medium); line-height: 1.5; }
}
```

- [ ] **Step 2: Commit**

```bash
git add app/globals.css
git commit -m "feat: merge Figma shadcn theme tokens into globals.css"
```

---

## Task 2: Copy shadcn/ui primitives

**Files:**
- Create: `components/ui/utils.ts` and 26 more files (full list below)

These files are copied verbatim from `src/app/components/ui/` — their internal imports (`./utils`, `./button`, `./use-mobile`) all stay relative and work unchanged. One exception: `sonner.tsx` imports `next-themes` which we removed; patch it to hardcode light theme.

- [ ] **Step 1: Create the components/ui directory and copy all files**

```bash
mkdir -p components/ui
cp src/app/components/ui/utils.ts components/ui/utils.ts
cp src/app/components/ui/use-mobile.ts components/ui/use-mobile.ts
cp src/app/components/ui/accordion.tsx components/ui/accordion.tsx
cp src/app/components/ui/alert-dialog.tsx components/ui/alert-dialog.tsx
cp src/app/components/ui/alert.tsx components/ui/alert.tsx
cp src/app/components/ui/aspect-ratio.tsx components/ui/aspect-ratio.tsx
cp src/app/components/ui/avatar.tsx components/ui/avatar.tsx
cp src/app/components/ui/badge.tsx components/ui/badge.tsx
cp src/app/components/ui/breadcrumb.tsx components/ui/breadcrumb.tsx
cp src/app/components/ui/button.tsx components/ui/button.tsx
cp src/app/components/ui/calendar.tsx components/ui/calendar.tsx
cp src/app/components/ui/card.tsx components/ui/card.tsx
cp src/app/components/ui/carousel.tsx components/ui/carousel.tsx
cp src/app/components/ui/chart.tsx components/ui/chart.tsx
cp src/app/components/ui/checkbox.tsx components/ui/checkbox.tsx
cp src/app/components/ui/collapsible.tsx components/ui/collapsible.tsx
cp src/app/components/ui/command.tsx components/ui/command.tsx
cp src/app/components/ui/context-menu.tsx components/ui/context-menu.tsx
cp src/app/components/ui/dialog.tsx components/ui/dialog.tsx
cp src/app/components/ui/drawer.tsx components/ui/drawer.tsx
cp src/app/components/ui/dropdown-menu.tsx components/ui/dropdown-menu.tsx
cp src/app/components/ui/form.tsx components/ui/form.tsx
cp src/app/components/ui/hover-card.tsx components/ui/hover-card.tsx
cp src/app/components/ui/input-otp.tsx components/ui/input-otp.tsx
cp src/app/components/ui/input.tsx components/ui/input.tsx
cp src/app/components/ui/label.tsx components/ui/label.tsx
cp src/app/components/ui/menubar.tsx components/ui/menubar.tsx
cp src/app/components/ui/navigation-menu.tsx components/ui/navigation-menu.tsx
cp src/app/components/ui/pagination.tsx components/ui/pagination.tsx
cp src/app/components/ui/popover.tsx components/ui/popover.tsx
cp src/app/components/ui/progress.tsx components/ui/progress.tsx
cp src/app/components/ui/radio-group.tsx components/ui/radio-group.tsx
cp src/app/components/ui/resizable.tsx components/ui/resizable.tsx
cp src/app/components/ui/scroll-area.tsx components/ui/scroll-area.tsx
cp src/app/components/ui/select.tsx components/ui/select.tsx
cp src/app/components/ui/separator.tsx components/ui/separator.tsx
cp src/app/components/ui/sheet.tsx components/ui/sheet.tsx
cp src/app/components/ui/sidebar.tsx components/ui/sidebar.tsx
cp src/app/components/ui/skeleton.tsx components/ui/skeleton.tsx
cp src/app/components/ui/slider.tsx components/ui/slider.tsx
cp src/app/components/ui/switch.tsx components/ui/switch.tsx
cp src/app/components/ui/table.tsx components/ui/table.tsx
cp src/app/components/ui/tabs.tsx components/ui/tabs.tsx
cp src/app/components/ui/textarea.tsx components/ui/textarea.tsx
cp src/app/components/ui/toggle-group.tsx components/ui/toggle-group.tsx
cp src/app/components/ui/toggle.tsx components/ui/toggle.tsx
cp src/app/components/ui/tooltip.tsx components/ui/tooltip.tsx
```

- [ ] **Step 2: Patch sonner.tsx to remove next-themes dependency**

Replace `components/ui/sonner.tsx` with:

```tsx
"use client";

import { Toaster as Sonner, ToasterProps } from "sonner";

function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      style={{ "--normal-bg": "var(--popover)", "--normal-text": "var(--popover-foreground)", "--normal-border": "var(--border)" } as React.CSSProperties}
      {...props}
    />
  );
}

export { Toaster };
```

- [ ] **Step 3: Copy ImageWithFallback**

```bash
cp src/app/components/figma/ImageWithFallback.tsx components/ui/image-with-fallback.tsx
```

Add `"use client"` as the first line of `components/ui/image-with-fallback.tsx`.

- [ ] **Step 4: Commit**

```bash
git add components/
git commit -m "feat: add shadcn/ui component library from Figma export"
```

---

## Task 3: Create lib/mock-data.ts

**Files:**
- Create: `lib/mock-data.ts`

This is a direct copy of `src/app/components/mockData.ts` with one change: `formatCurrency` switched from GBP (£) to NGN (₦). Per CLAUDE.md, currency is stored as kobo (integer) and displayed as naira. Mock values are labelled as naira-scale placeholders until real data is entered.

- [ ] **Step 1: Create lib/mock-data.ts**

```bash
cp src/app/components/mockData.ts lib/mock-data.ts
```

- [ ] **Step 2: Update formatCurrency to use NGN**

In `lib/mock-data.ts`, replace the `formatCurrency` function:

```ts
// Mock values are naira-scale placeholders.
// Real contract values are stored as kobo (integer); divide by 100 to display naira.
export const formatCurrency = (value: number | null): string => {
  if (value === null) return '—';
  if (value >= 1_000_000) return `₦${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₦${(value / 1_000).toFixed(0)}k`;
  return `₦${value.toLocaleString()}`;
};
```

- [ ] **Step 3: Commit**

```bash
git add lib/mock-data.ts
git commit -m "feat: add shared mock data with NGN currency formatting"
```

---

## Task 4: Create StatusBadge component

**Files:**
- Create: `components/status-badge.tsx`

Pure display component — no `useState`, stays as a Server Component.

- [ ] **Step 1: Create components/status-badge.tsx**

```tsx
import { ContractStatus, statusConfig } from '@/lib/mock-data';

interface StatusBadgeProps {
  status: ContractStatus;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const config = statusConfig[status];
  const sizeClasses = size === 'sm' ? 'px-1.5 py-0.5' : 'px-2 py-0.5';
  const fontSize = size === 'sm' ? '10.5px' : '11.5px';

  return (
    <span
      className={`inline-flex items-center rounded-md border ${config.bg} ${config.text} ${config.border} ${sizeClasses} font-medium whitespace-nowrap`}
      style={{ fontSize }}
    >
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 flex-shrink-0 ${
        status === 'active'            ? 'bg-emerald-500' :
        status === 'expiring_soon'     ? 'bg-amber-500' :
        status === 'pending_signature' ? 'bg-blue-500' :
        status === 'draft'             ? 'bg-gray-400' :
        status === 'expired' || status === 'terminated' ? 'bg-red-400' :
        status === 'renewed'           ? 'bg-teal-500' :
        'bg-slate-400'
      }`} />
      {config.label}
    </span>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add components/status-badge.tsx
git commit -m "feat: add StatusBadge component wired to lifecycle state machine statuses"
```

---

## Task 5: Create Sidebar component

**Files:**
- Create: `components/sidebar.tsx`

Key adaptations from the Figma original:
- Add `"use client"`
- Remove `onNavigate` prop — use `<Link>` from `next/link`
- Remove `notificationCount` prop — derive from data or hardcode 0 for now
- Derive `activeView` from `usePathname()` instead of prop
- All nav items kept (including future-milestone ones) so the sidebar doesn't break when those routes are added later

- [ ] **Step 1: Create components/sidebar.tsx**

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, FileText, BookOpen, PenLine,
  CalendarDays, Scale, BarChart3, Users, Settings,
  Bell, ChevronDown, Zap,
} from 'lucide-react';

const navItems = [
  { href: '/dashboard',  label: 'Dashboard',       icon: LayoutDashboard },
  { href: '/contracts',  label: 'Contracts',        icon: FileText },
  { href: '/templates',  label: 'Templates',        icon: BookOpen },
  { href: '/drafting',   label: 'AI Drafting',      icon: PenLine },
  { href: '/calendar',   label: 'Renewal Calendar', icon: CalendarDays },
  { href: '/lawyer',     label: 'Lawyer Review',    icon: Scale },
  { href: '/reports',    label: 'Reports',          icon: BarChart3 },
  { href: '/team',       label: 'Team',             icon: Users },
  { href: '/settings',   label: 'Settings',         icon: Settings },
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
```

- [ ] **Step 2: Commit**

```bash
git add components/sidebar.tsx
git commit -m "feat: add Sidebar component with Next.js Link-based navigation"
```

---

## Task 6: Create Header component

**Files:**
- Create: `components/header.tsx`

Adaptations: `"use client"`, title/subtitle derived from `usePathname()`, workspace name via prop, `onNewContract` navigates to `/contracts/new`.

- [ ] **Step 1: Create components/header.tsx**

```tsx
'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Search, Bell, ChevronDown, Plus } from 'lucide-react';

const PAGE_CONFIG: Record<string, { title: string; subtitle?: string; showNew?: boolean; newLabel?: string }> = {
  '/dashboard':  { title: 'Dashboard',           subtitle: 'Your contract overview',            showNew: true,  newLabel: 'New Contract' },
  '/contracts':  { title: 'Contract Repository', subtitle: 'All your contracts in one place',   showNew: true,  newLabel: 'New Contract' },
  '/templates':  { title: 'Template Library',    subtitle: '20 templates across 7 categories',  showNew: false },
  '/drafting':   { title: 'AI-Assisted Drafting',subtitle: 'Guided contract creation with AI',  showNew: false },
  '/calendar':   { title: 'Renewal Calendar',    subtitle: 'Upcoming renewals and deadlines',   showNew: false },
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
```

- [ ] **Step 2: Commit**

```bash
git add components/header.tsx
git commit -m "feat: add Header component with pathname-driven title and workspace name"
```

---

## Task 7: Update dashboard layout

**Files:**
- Modify: `app/(dashboard)/layout.tsx`

Replace the hand-rolled `<nav>` with `Sidebar` + `Header`. The layout fetches workspace + user from Supabase (already done) and passes them as props to Client Components.

- [ ] **Step 1: Rewrite app/(dashboard)/layout.tsx**

```tsx
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { logOut } from '@/lib/auth/actions'
import { Sidebar } from '@/components/sidebar'
import { Header } from '@/components/header'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
    include: { workspace: true },
  })

  const workspaceName = member?.workspace.name ?? 'My Workspace'
  const workspaceInitial = workspaceName.charAt(0).toUpperCase()
  const userName = user.email?.split('@')[0] ?? 'User'
  const userInitials = userName.slice(0, 2).toUpperCase()

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar
        workspaceName={workspaceName}
        workspaceInitial={workspaceInitial}
        userName={userName}
        userInitials={userInitials}
        userEmail={user.email ?? ''}
      />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          workspaceName={workspaceName}
          workspaceInitial={workspaceInitial}
        />
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add app/(dashboard)/layout.tsx
git commit -m "feat: wire Sidebar and Header into dashboard layout shell"
```

---

## Task 8: Create page components (MVP-1)

**Files:**
- Create: `components/dashboard.tsx`
- Create: `components/contract-repository.tsx`
- Create: `components/contract-detail.tsx`
- Create: `components/renewal-calendar.tsx`
- Create: `components/team-settings.tsx`

Each is a direct copy from `src/app/components/` with three changes:
1. Add `'use client'` as first line
2. Replace `import { ... } from './mockData'` with `import { ... } from '@/lib/mock-data'`
3. Replace `import { StatusBadge } from './StatusBadge'` with `import { StatusBadge } from '@/components/status-badge'`

Navigation callbacks (`onNavigate`, `onViewContract`, `onBack`) stay as props for now — they'll be wired in the page files.

- [ ] **Step 1: Copy and patch Dashboard**

```bash
cp src/app/components/Dashboard.tsx components/dashboard.tsx
```

Edit `components/dashboard.tsx`:
- Add `'use client'` as line 1
- Change `from './mockData'` → `from '@/lib/mock-data'`
- Change `from './StatusBadge'` → `from '@/components/status-badge'`

- [ ] **Step 2: Copy and patch ContractRepository**

```bash
cp src/app/components/ContractRepository.tsx components/contract-repository.tsx
```

Edit `components/contract-repository.tsx`:
- Add `'use client'` as line 1
- Change `from './mockData'` → `from '@/lib/mock-data'`
- Change `from './StatusBadge'` → `from '@/components/status-badge'`

- [ ] **Step 3: Copy and patch ContractDetail**

```bash
cp src/app/components/ContractDetail.tsx components/contract-detail.tsx
```

Edit `components/contract-detail.tsx`:
- Add `'use client'` as line 1
- Change `from './mockData'` → `from '@/lib/mock-data'`
- Change `from './StatusBadge'` → `from '@/components/status-badge'`

- [ ] **Step 4: Copy and patch RenewalCalendar**

```bash
cp src/app/components/RenewalCalendar.tsx components/renewal-calendar.tsx
```

Edit `components/renewal-calendar.tsx`:
- Add `'use client'` as line 1
- Change `from './mockData'` → `from '@/lib/mock-data'`

- [ ] **Step 5: Copy and patch TeamSettings**

```bash
cp src/app/components/TeamSettings.tsx components/team-settings.tsx
```

Edit `components/team-settings.tsx`:
- Add `'use client'` as line 1
- Change `from './mockData'` → `from '@/lib/mock-data'`

- [ ] **Step 6: Commit**

```bash
git add components/dashboard.tsx components/contract-repository.tsx components/contract-detail.tsx components/renewal-calendar.tsx components/team-settings.tsx
git commit -m "feat: add MVP-1 page components adapted from Figma export"
```

---

## Task 9: Copy future-milestone components (do not wire to routes)

**Files:**
- Create: `components/ai-drafting.tsx`
- Create: `components/template-library.tsx`
- Create: `components/bulk-upload.tsx`
- Create: `components/lawyer-review.tsx`
- Create: `components/reports.tsx`

Same three-line adaptation as Task 8. These are not yet connected to any route — they sit in `components/` ready for their milestone.

- [ ] **Step 1: Copy and patch all future components**

```bash
cp src/app/components/AIDrafting.tsx components/ai-drafting.tsx
cp src/app/components/TemplateLibrary.tsx components/template-library.tsx
cp src/app/components/BulkUpload.tsx components/bulk-upload.tsx
cp src/app/components/LawyerReview.tsx components/lawyer-review.tsx
cp src/app/components/Reports.tsx components/reports.tsx
```

For each file:
- Add `'use client'` as line 1
- Change `from './mockData'` → `from '@/lib/mock-data'`
- Change `from './StatusBadge'` → `from '@/components/status-badge'`

- [ ] **Step 2: Commit**

```bash
git add components/ai-drafting.tsx components/template-library.tsx components/bulk-upload.tsx components/lawyer-review.tsx components/reports.tsx
git commit -m "feat: copy future-milestone components from Figma export (not yet wired)"
```

---

## Task 10: Wire up Next.js pages

**Files:**
- Modify: `app/(dashboard)/dashboard/page.tsx`
- Create: `app/(dashboard)/contracts/page.tsx`
- Create: `app/(dashboard)/contracts/[id]/page.tsx`
- Create: `app/(dashboard)/calendar/page.tsx`
- Create: `app/(dashboard)/team/page.tsx`

Navigation callbacks use `useRouter` from `next/navigation`. `onViewContract(id)` → `router.push('/contracts/' + id)`. `onNavigate(view)` → `router.push('/' + view)`. `onBack()` → `router.back()`.

These page files are thin wrappers — they instantiate the component with the right navigation callbacks.

- [ ] **Step 1: Update app/(dashboard)/dashboard/page.tsx**

```tsx
'use client'

import { useRouter } from 'next/navigation'
import { Dashboard } from '@/components/dashboard'

export default function DashboardPage() {
  const router = useRouter()

  return (
    <Dashboard
      onViewContract={(id) => router.push(`/contracts/${id}`)}
      onNavigate={(view) => router.push(`/${view}`)}
    />
  )
}
```

- [ ] **Step 2: Create app/(dashboard)/contracts/page.tsx**

```tsx
'use client'

import { useRouter } from 'next/navigation'
import { ContractRepository } from '@/components/contract-repository'

export default function ContractsPage() {
  const router = useRouter()

  return (
    <ContractRepository
      onViewContract={(id) => router.push(`/contracts/${id}`)}
      onNewContract={() => router.push('/contracts/new')}
    />
  )
}
```

- [ ] **Step 3: Create app/(dashboard)/contracts/[id]/page.tsx**

```tsx
'use client'

import { useRouter, useParams } from 'next/navigation'
import { ContractDetail } from '@/components/contract-detail'

export default function ContractDetailPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()

  return (
    <ContractDetail
      contractId={id}
      onBack={() => router.push('/contracts')}
      onNavigate={(view) => router.push(`/${view}`)}
    />
  )
}
```

- [ ] **Step 4: Create app/(dashboard)/calendar/page.tsx**

```tsx
import { RenewalCalendar } from '@/components/renewal-calendar'

export default function CalendarPage() {
  return <RenewalCalendar />
}
```

- [ ] **Step 5: Create app/(dashboard)/team/page.tsx**

```tsx
import { TeamSettings } from '@/components/team-settings'

export default function TeamPage() {
  return <TeamSettings />
}
```

- [ ] **Step 6: Commit**

```bash
git add app/(dashboard)/dashboard/page.tsx app/(dashboard)/contracts/ app/(dashboard)/calendar/ app/(dashboard)/team/
git commit -m "feat: wire Figma page components to Next.js routes"
```

---

## Task 11: Verify the build

- [ ] **Step 1: Run npm install (if not done yet)**

```bash
npm install
```

Expected: resolves all new Radix UI, lucide-react, recharts, etc. packages without errors.

- [ ] **Step 2: Run the dev server**

```bash
npm run dev
```

Expected: server starts without compile errors on `http://localhost:3000`.

- [ ] **Step 3: Smoke-test the routes**

Visit each route while logged in and confirm the design renders:
- `/dashboard` — Stats tiles + Needs Attention panel visible
- `/contracts` — Contract table with tabs (Active / Inactive / Drafts)
- `/contracts/c001` — ContractDetail loads for the Office Lease
- `/calendar` — Calendar grid renders with event dots
- `/team` — Team member list with invite button

- [ ] **Step 4: Run lint**

```bash
npm run lint
```

Fix any errors before moving on.

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "feat: Milestone 2 Figma design integration complete — dashboard shell + contract repository live"
```

---

## Notes

- **Currency:** `formatCurrency` now uses `₦`. Mock values are naira-scale placeholders. When real contracts are created via the form, values must be stored as kobo (multiply naira input × 100 before saving to Prisma).
- **`/contracts/new`:** The "New Contract" button routes to `/contracts/new`. That page is built in Milestone 3 (contract CRUD). For now it will 404 — that is expected.
- **Future routes** (`/templates`, `/drafting`, `/lawyer`, `/reports`, `/settings`): The Sidebar links to these but the pages don't exist yet. Next.js will return 404 — expected until those milestones.
- **`src/` folder:** Leave it in place. It is the authoritative Figma design reference and contains the future-milestone components in their original form.
