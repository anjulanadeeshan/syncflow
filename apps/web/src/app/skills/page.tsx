'use client';

import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { SkillsView } from '@/components/learning/skills-view';

export default function SkillsPage() {
  return (
    <DashboardShell title="Skills" description="What you can do, what you are aiming for, and the evidence.">
      <SkillsView />
    </DashboardShell>
  );
}
