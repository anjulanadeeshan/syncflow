import Link from 'next/link';
import { PriorityIndicator } from '@/components/tasks/task-metadata';
import type { DashboardTaskCard, ProjectHealth, ProjectStatus } from '@/lib/dashboard/types';
import { cn } from '@/lib/ui/cn';

export function projectHref(organizationId: string, projectId: string) {
  return `/organizations/${organizationId}/projects/${projectId}`;
}

const healthConfig: Record<ProjectHealth, { label: string; className: string } | null> = {
  ON_TRACK: { label: 'On track', className: 'border-emerald-900/60 bg-emerald-950/30 text-emerald-300' },
  AT_RISK: { label: 'At risk', className: 'border-amber-900/60 bg-amber-950/30 text-amber-300' },
  BEHIND: { label: 'Behind', className: 'border-red-900/60 bg-red-950/30 text-red-300' },
  NOT_APPLICABLE: null,
};

export function HealthBadge({ health }: { health: ProjectHealth }) {
  const config = healthConfig[health];
  if (!config) return null;
  return <span className={cn('rounded border px-1.5 py-0.5 text-[11px] font-medium', config.className)}>{config.label}</span>;
}

export const projectStatusLabels: Record<ProjectStatus, string> = {
  PLANNING: 'Planning',
  ACTIVE: 'Active',
  ON_HOLD: 'On hold',
  COMPLETED: 'Completed',
};

/** "Overdue 3d", "Today", "Tomorrow", "in 4d" or a short date, relative to the user's today. */
export function describeDue(dueDate: string | null, todayIso: string): { text: string; overdue: boolean } {
  if (!dueDate) return { text: 'No due date', overdue: false };
  const dayMs = 86_400_000;
  const diffDays = Math.floor((new Date(dueDate).getTime() - new Date(todayIso).getTime()) / dayMs);
  if (diffDays < 0) return { text: `Overdue ${Math.abs(diffDays)}d`, overdue: true };
  if (diffDays === 0) return { text: 'Today', overdue: false };
  if (diffDays === 1) return { text: 'Tomorrow', overdue: false };
  if (diffDays < 7) return { text: `In ${diffDays}d`, overdue: false };
  return { text: new Date(dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), overdue: false };
}

export function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
}

export function TaskCardRow({ task, today }: { task: DashboardTaskCard; today: string }) {
  const due = describeDue(task.dueDate, today);
  return (
    <li>
      <Link
        href={projectHref(task.organizationId, task.project.id)}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 hover:bg-elevated"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: task.project.color }} aria-hidden="true" />
          <span className="shrink-0 text-xs text-muted">{task.project.key}-{task.number}</span>
          <span className="truncate text-sm">{task.title}</span>
        </span>
        <span className="flex items-center gap-3">
          <PriorityIndicator priority={task.priority} compact />
          <span className={cn('w-20 text-right text-xs', due.overdue ? 'text-red-400' : 'text-secondary')}>{due.text}</span>
        </span>
      </Link>
    </li>
  );
}

export function Card({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('overflow-hidden rounded-md border border-line bg-surface', className)}>
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="text-sm font-medium">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
