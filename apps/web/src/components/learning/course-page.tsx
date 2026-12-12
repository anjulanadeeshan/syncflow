'use client';

import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { CourseDetail } from './course-detail';

export function CoursePage({ courseId }: { courseId: string }) {
  return (
    <DashboardShell title="Course" description="Modules, notes and linked skills.">
      <CourseDetail courseId={courseId} />
    </DashboardShell>
  );
}
