'use client';

import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { MyTasksView } from '@/components/dashboard/my-tasks-view';

export default function MyTasksPage() {
  return (
    <DashboardShell title="My tasks" description="Tasks assigned to you, across every project.">
      <MyTasksView />
    </DashboardShell>
  );
}
