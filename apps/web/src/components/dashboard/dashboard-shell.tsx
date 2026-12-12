'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Award,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
  X,
  GraduationCap,
  ListChecks,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-context';
import { useOrganizations } from '@/lib/organizations/organization-context';
import { cn } from '@/lib/ui/cn';

type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  active: (pathname: string) => boolean;
};

function Brand({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <Link href="/dashboard" className="flex h-12 items-center gap-2.5 px-3" aria-label={collapsed ? "SyncFlow dashboard" : undefined}>
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-accent text-xs font-semibold text-white" aria-hidden="true">S</span>
      {!collapsed ? <span className="text-[15px] font-semibold tracking-tight text-foreground">SyncFlow</span> : null}
    </Link>
  );
}

function WorkspaceNavigation({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { organizations, selectedOrganization, isLoading, selectOrganization } = useOrganizations();
  const organizationId = selectedOrganization?.id;
  // A single (personal) workspace needs no switcher or team navigation.
  const multipleWorkspaces = organizations.length > 1;

  const items = useMemo<NavigationItem[]>(() => {
    const base: NavigationItem[] = [
      {
        label: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        active: (path) => path === '/dashboard',
      },
      {
        label: 'My tasks',
        href: '/my-tasks',
        icon: ListChecks,
        active: (path) => path === '/my-tasks',
      },
      {
        label: 'Learning',
        href: '/learning',
        icon: GraduationCap,
        active: (path) => path.startsWith('/learning'),
      },
      {
        label: 'Skills',
        href: '/skills',
        icon: Sparkles,
        active: (path) => path === '/skills',
      },
      {
        label: 'Certificates',
        href: '/certificates',
        icon: Award,
        active: (path) => path === '/certificates',
      },
      ...(multipleWorkspaces
        ? [
            {
              label: 'Organizations',
              href: '/organizations',
              icon: Building2,
              active: (path: string) => path === '/organizations',
            },
          ]
        : []),
    ];
    if (!organizationId) return base;
    return [
      ...base,
      {
        label: 'Projects',
        href: `/organizations/${organizationId}`,
        icon: FolderKanban,
        active: (path) =>
          path === `/organizations/${organizationId}` ||
          path.includes(`/organizations/${organizationId}/projects/`),
      },
      ...(multipleWorkspaces
        ? [
            {
              label: 'Team members',
              href: `/organizations/${organizationId}/settings#members`,
              icon: Users,
              active: (path: string) => path === `/organizations/${organizationId}/settings`,
            },
          ]
        : []),
      {
        label: 'Settings',
        href: `/organizations/${organizationId}/settings`,
        icon: Settings,
        active: (path) => path === `/organizations/${organizationId}/settings`,
      },
    ];
  }, [organizationId, multipleWorkspaces]);

  return (
    <>
      {multipleWorkspaces ? (
      <div className="border-y border-line px-2 py-2">
        {collapsed ? (
          <button
            type="button"
            title={selectedOrganization?.name ?? 'No organization selected'}
            className="grid h-9 w-full place-items-center rounded-md text-xs font-semibold text-secondary hover:bg-elevated"
          >
            {selectedOrganization?.name.slice(0, 2).toUpperCase() ?? '—'}
          </button>
        ) : (
          <label className="relative block">
            <span className="sr-only">Select organization</span>
            <Building2 className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
            <select
              value={selectedOrganization?.id ?? ''}
              disabled={isLoading || organizations.length === 0}
              onChange={(event) => {
                const nextId = event.target.value;
                selectOrganization(nextId);
                router.push(`/organizations/${nextId}`);
                onNavigate?.();
              }}
              className="h-9 w-full appearance-none truncate rounded-md border border-line-strong bg-app pl-8 pr-7 text-xs font-medium text-foreground outline-none transition-colors hover:border-muted focus:border-accent disabled:opacity-50"
            >
              {organizations.length === 0 ? <option value="">No organizations</option> : null}
              {organizations.map((organization) => (
                <option key={organization.id} value={organization.id}>{organization.name}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
          </label>
        )}
      </div>
      ) : <div className="border-t border-line" />}
      <nav className="flex-1 space-y-1 px-2 py-3" aria-label="Workspace navigation">
        {items.map((item) => {
          const active = item.active(pathname);
          const Icon = item.icon;
          return (
            <Link
              key={`${item.label}-${item.href}`}
              href={item.href}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-9 items-center gap-3 rounded-md px-2.5 text-sm transition-colors duration-150',
                active ? 'bg-elevated text-foreground' : 'text-secondary hover:bg-elevated/70 hover:text-foreground',
                collapsed && 'justify-center px-0',
              )}
            >
              <Icon className={cn('h-[17px] w-[17px] shrink-0', active ? 'text-accent' : 'text-muted')} aria-hidden="true" />
              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function DashboardShell({
  title,
  description,
  children,
  actions,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const router = useRouter();
  const { user, isLoading: authLoading, logout } = useAuth();
  const { selectedOrganization } = useOrganizations();
  const [loggingOut, setLoggingOut] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
  }, [authLoading, router, user]);

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    router.replace('/login');
  }

  function toggleCollapsed() {
    setCollapsed((current) => !current);
  }

  if (authLoading || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-app text-secondary">
        <div role="status" className="flex items-center gap-3 text-sm">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
          Loading your workspace…
        </div>
      </main>
    );
  }

  const sidebarFooter = (
    <div className="border-t border-line p-2">
      <div className={cn('flex items-center gap-2 rounded-md p-2', collapsed && 'justify-center px-0')}>
        <Link href="/account" title="Account settings" aria-label={collapsed ? 'Account settings' : undefined} className={cn('flex min-w-0 items-center gap-2 rounded-md hover:opacity-80', !collapsed && 'flex-1')}>
          <Avatar name={user.name} className="h-7 w-7" />
          {!collapsed ? (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium text-foreground">{user.name}</span>
              <span className="block truncate text-[11px] text-muted">{user.email}</span>
            </span>
          ) : null}
        </Link>
        {!collapsed ? (
          <button type="button" onClick={handleLogout} disabled={loggingOut} aria-label="Sign out" title="Sign out" className="rounded-md p-1.5 text-muted hover:bg-elevated hover:text-foreground disabled:opacity-50">
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-app text-foreground">
      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-sidebar transition-[width] duration-150 md:flex', collapsed ? 'w-16' : 'w-60')}>
        <div className="flex items-center justify-between pr-2">
          <Brand collapsed={collapsed} />
          {!collapsed ? (
            <button type="button" onClick={toggleCollapsed} aria-label="Collapse sidebar" title="Collapse sidebar" className="rounded-md p-1.5 text-muted hover:bg-elevated hover:text-foreground">
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        {collapsed ? (
          <button type="button" onClick={toggleCollapsed} aria-label="Expand sidebar" title="Expand sidebar" className="mx-auto mb-2 rounded-md p-2 text-muted hover:bg-elevated hover:text-foreground">
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
        <WorkspaceNavigation collapsed={collapsed} />
        {sidebarFooter}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button type="button" className="absolute inset-0 bg-black/60" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex h-full w-[min(85vw,280px)] flex-col border-r border-line bg-sidebar">
            <div className="flex items-center justify-between pr-3">
              <Brand />
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation" className="rounded-md p-2 text-muted hover:bg-elevated hover:text-foreground">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <WorkspaceNavigation collapsed={false} onNavigate={() => setMobileOpen(false)} />
            <div className="border-t border-line p-3">
              <div className="flex items-center gap-2">
                <Link href="/account" onClick={() => setMobileOpen(false)} className="flex min-w-0 flex-1 items-center gap-2" title="Account settings">
                  <Avatar name={user.name} />
                  <span className="min-w-0 flex-1 truncate text-sm">{user.name}</span>
                </Link>
                <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Sign out"><LogOut className="h-4 w-4" /></Button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      <div className={cn('min-h-screen transition-[padding] duration-150', collapsed ? 'md:pl-16' : 'md:pl-60')}>
        <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-line bg-app/95 px-4 backdrop-blur-sm sm:px-5">
          <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open navigation" className="rounded-md p-1.5 text-secondary hover:bg-elevated hover:text-foreground md:hidden">
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <nav className="flex min-w-0 items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
            {selectedOrganization ? (
              <>
                <Link href={`/organizations/${selectedOrganization.id}`} className="max-w-32 truncate hover:text-secondary">{selectedOrganization.name}</Link>
                <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </>
            ) : null}
            <span className="truncate text-secondary">{title}</span>
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1680px] px-4 py-5 sm:px-6 sm:py-6">
          <div className="mb-5 flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">{title}</h1>
              {description ? <p className="mt-1 max-w-3xl text-sm text-secondary">{description}</p> : null}
            </div>
            {actions ? <div className="shrink-0">{actions}</div> : null}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
