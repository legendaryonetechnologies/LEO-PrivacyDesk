import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Database,
  BookOpenCheck,
  Inbox,
  ListChecks,
  FileCheck2,
  ClipboardList,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  ShieldCheck,
  CheckCheck,
  ChevronRight,
} from 'lucide-react';
import { usePrivacyStore } from '../../store/usePrivacyStore';
import { ROLE_LIST, ROLE_META } from '../../lib/permissions';
import { cn, formatDateTime } from '../../lib/utils';
import { BrandLogo } from '../ui/Primitives';
import { GlobalSearch } from './GlobalSearch';
import { ToastContainer } from '../ui/ToastContainer';

interface NavGroup {
  label: string;
  items: Array<{
    label: string;
    to: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }>;
}

const ROUTE_LABELS: Record<string, string> = {
  '': 'Dashboard',
  inventory: 'Data Inventory & Owners',
  consents: 'Consent Record Ledger',
  requests: 'Request Intake',
  tasks: 'Tasks & Search Log',
  reviews: 'Review & Response Draft',
  audit: 'Audit & Reporting',
  reports: 'Reports & Analytics',
  settings: 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const activeRole = usePrivacyStore((s) => s.activeRole);
  const activeUserId = usePrivacyStore((s) => s.activeUserId);
  const staff = usePrivacyStore((s) => s.staff);
  const setActiveRole = usePrivacyStore((s) => s.setActiveRole);
  const theme = usePrivacyStore((s) => s.settings.theme);
  const toggleTheme = usePrivacyStore((s) => s.toggleTheme);
  const notifications = usePrivacyStore((s) => s.notifications);
  const markNotificationRead = usePrivacyStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = usePrivacyStore((s) => s.markAllNotificationsRead);
  const requests = usePrivacyStore((s) => s.requests);
  const reviews = usePrivacyStore((s) => s.reviews);
  const tasks = usePrivacyStore((s) => s.tasks);

  const activeUser = staff.find((u) => u.id === activeUserId) ?? staff[0];
  const unreadCount = notifications.filter((n) => !n.read).length;
  const openRequestsCount = requests.filter(
    (r) => !r.archived && r.status !== 'Closed' && r.status !== 'Rejected'
  ).length;
  const pendingReviewsCount = reviews.filter(
    (r) => !r.archived && r.approvalDecision === 'Pending Review'
  ).length;
  const openTasksCount = tasks.filter(
    (t) => !t.archived && t.status !== 'Completed' && t.status !== 'Cancelled'
  ).length;

  // Apply dark mode class to root element
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  // Global Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navGroups: NavGroup[] = [
    {
      label: 'Overview',
      items: [
        { label: 'Dashboard', to: '/', icon: LayoutDashboard },
      ],
    },
    {
      label: 'Privacy Operations',
      items: [
        { label: 'Request Intake', to: '/requests', icon: Inbox, badge: openRequestsCount },
        { label: 'Tasks & Search Log', to: '/tasks', icon: ListChecks, badge: openTasksCount },
        { label: 'Review & Drafts', to: '/reviews', icon: FileCheck2, badge: pendingReviewsCount },
      ],
    },
    {
      label: 'Registers & Logs',
      items: [
        { label: 'Data Inventory', to: '/inventory', icon: Database },
        { label: 'Consent Ledger', to: '/consents', icon: BookOpenCheck },
        { label: 'Audit & Logs', to: '/audit', icon: ClipboardList },
      ],
    },
    {
      label: 'Insights & Admin',
      items: [
        { label: 'Reports & Analytics', to: '/reports', icon: BarChart3 },
        { label: 'Settings', to: '/settings', icon: Settings },
      ],
    },
  ];

  const pathSegments = location.pathname.split('/').filter(Boolean);
  const rootSection = pathSegments[0] ?? '';
  const breadcrumbLabel = ROUTE_LABELS[rootSection] ?? rootSection;

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="h-14 flex items-center justify-between px-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <BrandLogo compact={!isMobile && collapsed} />
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            {(!collapsed || isMobile) && (
              <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => isMobile && setMobileOpen(false)}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                        isActive
                          ? 'bg-lavender-50 text-lavender-700 dark:bg-lavender-950/60 dark:text-lavender-300'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white',
                        !isMobile && collapsed && 'justify-center px-0'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {(!collapsed || isMobile) && (
                      <>
                        <span className="truncate flex-1">{item.label}</span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 dark:border-slate-800 p-2.5 shrink-0">
        {(!collapsed || isMobile) && (
          <div className="rounded-lg bg-mint-50/70 dark:bg-mint-950/30 border border-mint-200/70 dark:border-mint-900/50 px-2.5 py-2 mb-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-mint-800 dark:text-mint-300">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Local Demo Mode</span>
            </div>
            <p className="text-[10px] text-mint-700/90 dark:text-mint-400/90 mt-0.5 leading-snug">
              Synthetic records saved in browser storage only.
            </p>
          </div>
        )}
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="w-full flex items-center justify-center gap-2 rounded-lg py-1.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 no-print z-30',
          collapsed ? 'w-[64px]' : 'w-[240px]'
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex no-print"
          onClick={() => setMobileOpen(false)}
        >
          <div className="w-[260px] max-w-[85vw] h-full" onClick={(e) => e.stopPropagation()}>
            {renderSidebarContent(true)}
          </div>
          <div className="flex-1 bg-slate-950/40 backdrop-blur-[1px]" />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 px-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                PrivacyDesk
              </button>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
              <span className="font-medium text-slate-900 dark:text-white truncate">
                {breadcrumbLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1.5 text-xs text-slate-500 hover:border-lavender-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search records...</span>
              <kbd className="hidden md:inline-block rounded bg-white dark:bg-slate-900 px-1 py-0.5 text-[10px] border border-slate-200 dark:border-slate-700 font-mono">
                Ctrl K
              </kbd>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light or dark mode"
              title="Toggle appearance"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setRoleMenuOpen(false);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500" />
                )}
              </button>

              {notifOpen && (
                <div className="fixed sm:absolute right-4 sm:right-0 top-14 sm:top-full mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 z-40 overflow-hidden">
                  <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="inline-flex items-center gap-1 text-[11px] text-lavender-600 hover:text-lavender-700 dark:text-lavender-400 cursor-pointer"
                      >
                        <CheckCheck className="h-3 w-3" /> Mark all
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500">All caught up.</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            if (n.link) navigate(n.link);
                          }}
                          className={cn(
                            'w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer',
                            !n.read && 'bg-lavender-50/40 dark:bg-lavender-950/20'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-900 dark:text-white">
                              {n.title}
                            </span>
                            {!n.read && (
                              <span className="h-1.5 w-1.5 rounded-full bg-lavender-600 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            {n.message}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-1">
                            {formatDateTime(n.createdAt)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Simulated Role Switcher & Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 pl-1.5 pr-2.5 py-1 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <div className="h-6 w-6 rounded-full bg-lavender-600 text-white text-[10px] font-semibold flex items-center justify-center">
                  {activeUser?.name
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2) ?? 'AD'}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-[11px] font-semibold text-slate-900 dark:text-white truncate max-w-[110px]">
                    {activeUser?.name.split(' ')[0] ?? 'Demo Admin'}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {ROLE_META[activeRole].shortLabel}
                  </div>
                </div>
              </button>

              {roleMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 z-40 p-2">
                  <div className="px-2.5 py-2 border-b border-slate-100 dark:border-slate-800 mb-1.5">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {activeUser?.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{activeUser?.email}</div>
                    <div className="mt-1 text-[10px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 rounded px-1.5 py-0.5 inline-block">
                      Simulated frontend role switcher
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    {ROLE_LIST.map((role) => {
                      const meta = ROLE_META[role];
                      const active = role === activeRole;
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => {
                            setActiveRole(role);
                            setRoleMenuOpen(false);
                          }}
                          className={cn(
                            'w-full text-left rounded-lg px-2.5 py-2 transition-colors cursor-pointer',
                            active
                              ? 'bg-lavender-50 dark:bg-lavender-950/50'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-900 dark:text-white">
                              {meta.label}
                            </span>
                            {active && (
                              <span className="text-[10px] font-semibold text-lavender-600 dark:text-lavender-400">
                                Active
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            {meta.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main
          className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto"
          onClick={() => {
            if (notifOpen) setNotifOpen(false);
            if (roleMenuOpen) setRoleMenuOpen(false);
          }}
        >
          {children}
        </main>

        {/* Subtle Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 px-6 py-2.5 text-[11px] text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-1 no-print">
          <span>
            LEO PrivacyDesk · Powered by{' '}
            <a
              href="https://www.legendaryone.in"
              target="_blank"
              rel="noreferrer"
              className="hover:text-lavender-600 dark:hover:text-lavender-400 font-medium"
            >
              Legendary One
            </a>{' '}
            · Where Innovation Meets Excellence
          </span>
          <span>Synthetic demonstration workspace · Browser-local storage</span>
        </footer>
      </div>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastContainer />
    </div>
  );
}

