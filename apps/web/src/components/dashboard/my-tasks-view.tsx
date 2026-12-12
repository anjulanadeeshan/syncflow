'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { listMyTasks } from '@/lib/dashboard/api';
import { getDashboard } from '@/lib/dashboard/api';
import { useCachedResource } from '@/lib/dashboard/use-cached-resource';
import type { DashboardTaskCard, MyTasksFilters } from '@/lib/dashboard/types';
import type { TaskPriority } from '@/lib/tasks/types';
import { cn } from '@/lib/ui/cn';
import { Card, TaskCardRow, describeDue } from './dashboard-parts';

type Grouping = 'due' | 'project' | 'priority';
type View = 'all' | 'today';

const selectClass = 'h-9 rounded-md border border-line bg-surface px-2 text-sm text-foreground focus:border-accent focus:outline-none';
const priorityOrder: TaskPriority[] = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];

function initialDue(): MyTasksFilters['due'] {
  if (typeof window === 'undefined') return undefined;
  const value = new URLSearchParams(window.location.search).get('due');
  return value === 'overdue' || value === 'today' || value === 'week' || value === 'none' ? value : undefined;
}

function groupTasks(tasks: DashboardTaskCard[], grouping: Grouping, today: string) {
  const groups = new Map<string, { label: string; order: number; tasks: DashboardTaskCard[] }>();
  for (const task of tasks) {
    let key: string;
    let label: string;
    let order: number;
    if (grouping === 'project') {
      key = task.project.id;
      label = task.project.name;
      order = 0;
    } else if (grouping === 'priority') {
      key = task.priority;
      label = task.priority.charAt(0) + task.priority.slice(1).toLowerCase();
      order = priorityOrder.indexOf(task.priority);
    } else {
      const due = describeDue(task.dueDate, today);
      key = due.overdue ? 'overdue' : task.dueDate ? (due.text === 'Today' ? 'today' : due.text === 'Tomorrow' || due.text.startsWith('In ') ? 'week' : 'later') : 'none';
      label = { overdue: 'Overdue', today: 'Today', week: 'This week', later: 'Later', none: 'No due date' }[key]!;
      order = ['overdue', 'today', 'week', 'later', 'none'].indexOf(key);
    }
    const group = groups.get(key) ?? { label, order, tasks: [] };
    group.tasks.push(task);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
}

export function MyTasksView() {
  const [view, setView] = useState<View>('all');
  const [grouping, setGrouping] = useState<Grouping>('due');
  const [filters, setFilters] = useState<MyTasksFilters>(() => ({ due: initialDue() }));

  // The project list for the filter comes from the (cached) dashboard payload.
  const dashboard = useCachedResource('dashboard', getDashboard);
  const effective: MyTasksFilters = view === 'today' ? { ...filters, due: undefined } : filters;
  const key = `my-tasks:${view}:${JSON.stringify(effective)}`;
  const { data, error, isLoading } = useCachedResource(key, async () => {
    if (view === 'today') {
      // Today = due today + overdue: one request, filtered client-side from `week`.
      const result = await listMyTasks({ ...filters, due: 'week' });
      return result;
    }
    return listMyTasks(filters);
  });

  const today = data ? dashboard.data?.today ?? new Date().toISOString() : new Date().toISOString();
  const tasks = useMemo(() => {
    if (!data) return [];
    if (view !== 'today') return data.tasks;
    const end = new Date(today).getTime() + 86_400_000;
    return data.tasks.filter((task) => task.dueDate && new Date(task.dueDate).getTime() < end);
  }, [data, view, today]);
  const groups = useMemo(() => groupTasks(tasks, view === 'today' ? 'due' : grouping, today), [tasks, grouping, view, today]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-md border border-line bg-surface p-0.5" role="tablist" aria-label="Task view">
          {(['all', 'today'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={view === value}
              onClick={() => setView(value)}
              className={cn('h-8 rounded px-3 text-sm', view === value ? 'bg-elevated text-foreground' : 'text-secondary hover:text-foreground')}
            >
              {value === 'all' ? 'All tasks' : 'Today'}
            </button>
          ))}
        </div>

        {view === 'all' ? (
          <>
            <select aria-label="Filter by project" className={selectClass} value={filters.projectId ?? ''} onChange={(event) => setFilters({ ...filters, projectId: event.target.value || undefined })}>
              <option value="">All projects</option>
              {dashboard.data?.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
            <select aria-label="Filter by priority" className={selectClass} value={filters.priority ?? ''} onChange={(event) => setFilters({ ...filters, priority: (event.target.value || undefined) as TaskPriority | undefined })}>
              <option value="">Any priority</option>
              {priorityOrder.map((priority) => <option key={priority} value={priority}>{priority.charAt(0) + priority.slice(1).toLowerCase()}</option>)}
            </select>
            <select aria-label="Filter by due date" className={selectClass} value={filters.due ?? ''} onChange={(event) => setFilters({ ...filters, due: (event.target.value || undefined) as MyTasksFilters['due'] })}>
              <option value="">Any due date</option>
              <option value="overdue">Overdue</option>
              <option value="today">Due today</option>
              <option value="week">Next 7 days</option>
              <option value="none">No due date</option>
            </select>
            <select aria-label="Group by" className={selectClass} value={grouping} onChange={(event) => setGrouping(event.target.value as Grouping)}>
              <option value="due">Group by due date</option>
              <option value="project">Group by project</option>
              <option value="priority">Group by priority</option>
            </select>
            <label className="flex items-center gap-2 text-sm text-secondary">
              <input type="checkbox" checked={Boolean(filters.includeDone)} onChange={(event) => setFilters({ ...filters, includeDone: event.target.checked })} />
              Show completed
            </label>
          </>
        ) : null}
      </div>

      {isLoading && !data ? (
        <div className="rounded-md border border-line bg-surface p-5 text-secondary">Loading tasks…</div>
      ) : error && !data ? (
        <div role="alert" className="rounded-md border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300">{error}</div>
      ) : groups.length === 0 ? (
        <div className="rounded-md border border-dashed border-line-strong p-10 text-center">
          <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-400" aria-hidden="true" />
          <h2 className="mt-3 font-medium">{view === 'today' ? 'Nothing due today' : 'No tasks match'}</h2>
          <p className="mt-1 text-sm text-secondary">{view === 'today' ? 'Enjoy the clear day.' : 'Tasks assigned to you will appear here.'}</p>
        </div>
      ) : (
        groups.map((group) => (
          <Card key={group.label} title={group.label} action={<span className="text-xs text-muted">{group.tasks.length}</span>}>
            <ul className="divide-y divide-line">{group.tasks.map((task) => <TaskCardRow key={task.id} task={task} today={today} />)}</ul>
          </Card>
        ))
      )}
      {data && data.total > data.tasks.length && view === 'all' ? (
        <p className="text-center text-xs text-muted">Showing {data.tasks.length} of {data.total}. Narrow the filters to see the rest.</p>
      ) : null}
    </div>
  );
}
