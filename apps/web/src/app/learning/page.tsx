'use client';

import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { LearningHub } from '@/components/learning/learning-hub';

export default function LearningPage() {
  return (
    <DashboardShell title="Learning" description="Courses, study time and goals.">
      <LearningHub />
    </DashboardShell>
  );
}
