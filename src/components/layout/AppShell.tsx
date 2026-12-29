
import React, { useState } from 'react';
import {
  BarChart3,
  Clock,
  Compass,
  Database,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { AppRoute, UserProfile } from '../../types/analytics';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  user: UserProfile;
  onLogout: () => void;
  onPrimaryAction: () => void;
  primaryActionLabel: string;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  route: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  section?: 'main' | 'account';
}> = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'main' },
  { route: 'datasets', label: 'Datasets', icon: Database, section: 'main' },
  { route: 'analyst', label: 'AI Analyst', icon: Sparkles, section: 'main' },
  { route: 'history', label: 'History', icon: Clock, section: 'main' },
  { route: 'reports', label: 'Reports', icon: FileText, section: 'main' },
  { route: 'profile', label: 'Profile', icon: User, section: 'account' },
  { route: 'farewell', label: 'Farewell', icon: Compass, section: 'account' },
];

const ROUTE_TITLES: Record<AppRoute, { title: string; breadcrumb: string }> = {
  dashboard: { title: 'Analytics Overview', breadcrumb: 'Workspace / Dashboard' },
  datasets: { title: 'Dataset Library', breadcrumb: 'Workspace / Datasets' },
  analyst: { title: 'AI Data Analyst', breadcrumb: 'Workspace / AI Analyst' },
  history: { title: 'Analysis History', breadcrumb: 'Workspace / History' },
  reports: { title: 'Reports & Exports', breadcrumb: 'Workspace / Reports' },
  profile: { title: 'Profile & Settings', breadcrumb: 'Account / Profile' },
  farewell: { title: 'Farewell', breadcrumb: 'Account / Farewell' },
};

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  user,
  onLogout,
  onPrimaryAction,
  primaryActionLabel,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelectRoute = (route: AppRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-700 text-white">
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="truncate font-semibold tracking-tight text-slate-900">
            Data Explorer 2.0
          </span>
        </div>

        <nav className="space-y-6 px-3 py-5" aria-label="Workspace navigation">
          <div className="space-y-1">
            <p className="px-3 pb-1 text-xs font-medium text-slate-400">Workspace</p>
            {NAV_ITEMS.filter((item) => item.section === 'main').map((item) => {
              const Icon = item.icon;
              const isActive = activeRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleSelectRoute(item.route)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1 border-t border-slate-200 pt-4">
            <p className="px-3 pb-1 text-xs font-medium text-slate-400">Account</p>
            {NAV_ITEMS.filter((item) => item.section === 'account').map((item) => {
              const Icon = item.icon;
              const isActive = activeRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleSelectRoute(item.route)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Account details without profile image */}
      <div className="border-t border-slate-200 p-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
          <p className="truncate text-xs text-slate-500">{user.email}</p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  const headerMeta = ROUTE_TITLES[activeRoute];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:block">
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="hidden text-xs text-slate-500 sm:block">{headerMeta.breadcrumb}</p>
              <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
                {headerMeta.title}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap sm:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{primaryActionLabel}</span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
};
