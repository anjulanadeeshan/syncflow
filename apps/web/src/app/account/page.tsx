'use client';

import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { AccountSettings } from '@/components/account/account-settings';

export default function AccountPage() {
  return (
    <DashboardShell title="Account" description="Your profile, time zone, and password.">
      <AccountSettings />
    </DashboardShell>
  );
}
