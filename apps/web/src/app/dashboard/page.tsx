'use client';

import Link from 'next/link';
import { Building2 } from 'lucide-react';
import { DashboardOverview } from '@/components/dashboard/dashboard-overview';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { useAuth } from '@/lib/auth/auth-context';
import { useOrganizations } from '@/lib/organizations/organization-context';

export default function DashboardPage() {
  const { user } = useAuth();
  const { organizations, isLoading } = useOrganizations();

  return (
    <DashboardShell title={`Welcome${user ? `, ${user.name}` : ''}`} description="Everything you're working on, across all projects.">
      {!isLoading && organizations.length === 0 ? (
        <div className="rounded-md border border-dashed border-line-strong p-10 text-center">
          <Building2 className="mx-auto h-5 w-5 text-muted" aria-hidden="true" />
          <h2 className="mt-3 font-medium text-foreground">Create your first workspace</h2>
          <p className="mt-1 text-sm text-secondary">A workspace holds your projects and tasks.</p>
          <Link href="/organizations" className="mt-5 inline-flex h-9 items-center rounded-md bg-accent px-4 text-sm font-medium hover:bg-[#7680e3]">Get started</Link>
        </div>
      ) : (
        <DashboardOverview />
      )}
    </DashboardShell>
  );
}
