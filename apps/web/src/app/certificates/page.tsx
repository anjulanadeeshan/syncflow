'use client';

import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { CertificatesView } from '@/components/learning/certificates-view';

export default function CertificatesPage() {
  return (
    <DashboardShell title="Certificates" description="Qualifications and credentials, with links that prove them.">
      <CertificatesView />
    </DashboardShell>
  );
}
