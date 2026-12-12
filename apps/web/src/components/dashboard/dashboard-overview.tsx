'use client';

import Link from 'next/link';
import { AlertTriangle, CalendarClock, CheckCircle2, FolderKanban, ListTodo, Pin } from 'lucide-react';
import { getDashboard } from '@/lib/dashboard/api';
import { getLearningSummary } from '@/lib/learning/api';
import { ProgressBar, formatMinutes } from '@/components/learning/learning-ui';
import { countdownLabel } from '@/components/project-work/milestones-view';
import { useCachedResource } from '@/lib/dashboard/use-cached-resource';
import type { Dashboard } from '@/lib/dashboard/types';
import { cn } from '@/lib/ui/cn';
import { Card, HealthBadge, TaskCardRow, describeDue, formatDate, projectHref, projectStatusLabels } from './dashboard-parts';

const priorityBars = [
  { key: 'URGENT', label: 'Urgent', color: 'bg-red-400' },
  { key: 'HIGH', label: 'High', color: 'bg-amber-400' },
  { key: 'MEDIUM', label: 'Medium', color: 'bg-blue-400' },
  { key: 'LOW', label: 'Low', color: 'bg-slate-500' },
] as const;

function SummaryCard({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof ListTodo; tone?: 'danger' }) {
  return (
    <div className="rounded-md border border-line bg-surface p-4">
      <div className="flex items-center justify-between text-xs text-muted">
        <span>{label}</span>
        <Icon className={cn('h-4 w-4', tone === 'danger' && value > 0 ? 'text-red-400' : 'text-muted')} aria-hidden="true" />
      </div>
      <p className={cn('mt-2 text-2xl font-semibold tabular-nums', tone === 'danger' && value > 0 && 'text-red-400')}>{value}</p>
    </div>
  );
}

function CompletionTrend({ trend }: { trend: Dashboard['completionTrend'] }) {
  const max = Math.max(1, ...trend.map((entry) => entry.count));
  const total = trend.reduce((sum, entry) => sum + entry.count, 0);
  return (
    <div className="p-4">
      <p className="text-xs text-secondary">{total} completed in the last 30 days</p>
      <div className="mt-3 flex h-24 items-end gap-0.5" role="img" aria-label={`Tasks completed per day, ${total} in total over 30 days`}>
        {trend.map((entry) => (
          <div key={entry.date} title={`${entry.date}: ${entry.count}`} className="flex h-full flex-1 items-end">
            <div
              className={cn('w-full rounded-sm', entry.count ? 'bg-accent' : 'bg-line')}
              style={{ height: entry.count ? `${Math.max(8, (entry.count / max) * 100)}%` : '3px' }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function MilestonesCard({ milestones }: { milestones: Dashboard['milestones'] }) {
  if (milestones.length === 0) return null;
  const tone = { OVERDUE: 'text-red-300', DUE_SOON: 'text-amber-300', UPCOMING: 'text-secondary' } as const;
  return (
    <Card title="Milestones">
      <ul className="divide-y divide-line">
        {milestones.map((milestone) => (
          <li key={milestone.id}>
            <Link href={`${projectHref(milestone.organizationId, milestone.project.id)}/milestones`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-elevated">
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: milestone.project.color }} aria-hidden="true" />
                <span className="truncate">{milestone.title}</span>
                <span className="shrink-0 text-xs text-muted">{milestone.project.key}</span>
              </span>
              <span className={`shrink-0 text-xs tabular-nums ${tone[milestone.state]}`}>{countdownLabel(milestone)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function LearningSnapshot() {
  const { data } = useCachedResource('learning:summary', getLearningSummary);
  if (!data) return null;
  const hasAnything = data.activeCourses.length > 0 || data.goals.length > 0 || data.minutesLast7Days > 0 || data.streak.longest > 0;
  return (
    <Card title="Learning" action={<Link href="/learning" className="text-xs text-accent hover:underline">Open</Link>}>
      {!hasAnything ? (
        <EmptyLine>Track a course or log study time to see your progress here.</EmptyLine>
      ) : (
        <div className="grid gap-5 p-4 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex gap-6 md:block md:space-y-3">
            <div><p className="text-xs text-muted">Study streak</p><p className="text-xl font-semibold tabular-nums">{data.streak.current} day{data.streak.current === 1 ? '' : 's'}</p></div>
            <div><p className="text-xs text-muted">Last 7 days</p><p className="text-xl font-semibold tabular-nums">{formatMinutes(data.minutesLast7Days)}</p></div>
          </div>
          <div>
            <p className="text-xs text-muted">In progress</p>
            {data.activeCourses.length ? (
              <ul className="mt-2 space-y-3">
                {data.activeCourses.slice(0, 3).map((course) => (
                  <li key={course.id}>
                    <Link href={`/learning/courses/${course.id}`} className="block hover:opacity-80">
                      <span className="flex justify-between gap-2 text-sm"><span className="truncate">{course.title}</span><span className="tabular-nums text-secondary">{course.progressPercent}%</span></span>
                      <span className="mt-1 block"><ProgressBar percent={course.progressPercent} label={`${course.title} progress`} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-secondary">No course in progress.</p>}
          </div>
          <div>
            <p className="text-xs text-muted">Goals and credentials</p>
            <ul className="mt-2 space-y-3 text-sm">
              {data.goals.slice(0, 2).map((goal) => (
                <li key={goal.id}>
                  <span className="flex justify-between gap-2"><span className="truncate">{goal.type === 'WEEKLY_STUDY_HOURS' ? `${goal.target} h per week` : `${goal.target} course${goal.target === 1 ? '' : 's'}`}</span><span className="tabular-nums text-secondary">{goal.progress.current}/{goal.progress.target}</span></span>
                  <span className="mt-1 block"><ProgressBar percent={goal.progress.percent} label="Goal progress" /></span>
                </li>
              ))}
              {data.certificates.needingAttention.slice(0, 2).map((certificate) => (
                <li key={certificate.id} className="text-xs text-amber-300">{certificate.title}: {certificate.expiryStatus === 'EXPIRED' ? 'expired' : 'expires soon'}</li>
              ))}
              <li className="text-xs text-secondary">{data.certificates.issuedThisYear} certificate{data.certificates.issuedThisYear === 1 ? '' : 's'} this year · {data.skills.improvedLast90Days} skill{data.skills.improvedLast90Days === 1 ? '' : 's'} improved this quarter</li>
            </ul>
          </div>
        </div>
      )}
    </Card>
  );
}

function EmptyLine({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-center text-sm text-secondary">{children}</p>;
}

export function DashboardOverview() {
  const { data, error, isLoading } = useCachedResource('dashboard', getDashboard);

  if (isLoading && !data) {
    return <div className="rounded-md border border-line bg-surface p-5 text-secondary">Loading your dashboard…</div>;
  }
  if (error && !data) {
    return <div role="alert" className="rounded-md border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300">{error}</div>;
  }
  if (!data) return null;

  if (data.projects.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-line-strong p-10 text-center">
        <FolderKanban className="mx-auto h-5 w-5 text-muted" aria-hidden="true" />
        <h2 className="mt-3 font-medium">No projects yet</h2>
        <p className="mt-1 text-sm text-secondary">Create a project and it will show up here with its progress.</p>
        <Link href="/organizations" className="mt-5 inline-flex h-9 items-center rounded-md bg-accent px-4 text-sm font-medium hover:bg-[#7680e3]">Go to projects</Link>
      </div>
    );
  }

  const { summary } = data;
  const maxPriority = Math.max(1, ...Object.values(data.workloadByPriority));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <SummaryCard label="Active projects" value={summary.activeProjects} icon={FolderKanban} />
        <SummaryCard label="Open tasks" value={summary.openTasks} icon={ListTodo} />
        <SummaryCard label="Overdue" value={summary.overdueTasks} icon={AlertTriangle} tone="danger" />
        <SummaryCard label="Due this week" value={summary.dueThisWeek} icon={CalendarClock} />
        <SummaryCard label="Done this week" value={summary.completedThisWeek} icon={CheckCircle2} />
      </div>

      <Card title="Projects" action={<span className="text-xs text-muted">{summary.totalProjects} total</span>}>
        <ul className="divide-y divide-line">
          {data.projects.map((project) => {
            const next = describeDue(project.nextDeadline, data.today);
            return (
              <li key={project.id}>
                <Link href={projectHref(project.organizationId, project.id)} className="grid gap-2 px-4 py-3 hover:bg-elevated sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: project.color }} aria-hidden="true" />
                    <span className="truncate text-sm font-medium">{project.name}</span>
                    {project.pinned ? <Pin className="h-3 w-3 shrink-0 text-muted" aria-label="Pinned" /> : null}
                    <HealthBadge health={project.health} />
                    {project.status !== 'ACTIVE' ? <span className="text-[11px] text-muted">{projectStatusLabels[project.status]}</span> : null}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center justify-between text-xs text-secondary">
                      <span>{project.doneTasks}/{project.totalTasks} done</span>
                      <span className="tabular-nums">{project.progressPercent}%</span>
                    </span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={project.progressPercent} aria-valuemin={0} aria-valuemax={100} aria-label={`${project.name} progress`}>
                      <span className="block h-full rounded-full" style={{ width: `${project.progressPercent}%`, backgroundColor: project.color }} />
                    </span>
                  </span>
                  <span className="flex items-center gap-3 text-xs text-secondary sm:justify-end">
                    {project.overdueTasks ? <span className="text-red-400">{project.overdueTasks} overdue</span> : null}
                    <span title={project.targetDate ? `Target ${formatDate(project.targetDate)}` : undefined}>
                      {project.nextDeadline ? `Next: ${next.text}` : 'No deadline'}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Needs attention" action={<Link href="/my-tasks?due=overdue" className="text-xs text-accent hover:underline">All my tasks</Link>}>
          {data.attention.length ? (
            <ul className="divide-y divide-line">{data.attention.map((task) => <TaskCardRow key={task.id} task={task} today={data.today} />)}</ul>
          ) : (
            <EmptyLine>Nothing due today or overdue. Nice.</EmptyLine>
          )}
        </Card>
        <Card title="Upcoming — next 14 days">
          {data.upcoming.length ? (
            <ul className="divide-y divide-line">{data.upcoming.map((task) => <TaskCardRow key={task.id} task={task} today={data.today} />)}</ul>
          ) : (
            <EmptyLine>No deadlines in the next two weeks.</EmptyLine>
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Open work by priority">
          <ul className="space-y-3 p-4">
            {priorityBars.map((bar) => {
              const count = data.workloadByPriority[bar.key];
              return (
                <li key={bar.key} className="grid grid-cols-[64px_minmax(0,1fr)_32px] items-center gap-3 text-xs">
                  <span className="text-secondary">{bar.label}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-line"><span className={cn('block h-full rounded-full', bar.color)} style={{ width: `${(count / maxPriority) * 100}%` }} /></span>
                  <span className="text-right tabular-nums">{count}</span>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="Completed per day"><CompletionTrend trend={data.completionTrend} /></Card>
      </div>

      <MilestonesCard milestones={data.milestones} />

      <LearningSnapshot />

      <Card title="Recent activity">
        {data.recentActivity.length ? (
          <ul className="divide-y divide-line">
            {data.recentActivity.map((event) => (
              <li key={event.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 truncate">
                  <span className="font-medium">{event.actor.name}</span>{' '}
                  <span className="text-secondary">{event.action.replaceAll('.', ' ').replaceAll('_', ' ').toLowerCase()}</span>{' '}
                  <span className="text-muted">{event.task.project.key}-{event.task.number}</span> {event.task.title}
                </span>
                <time className="shrink-0 text-xs text-muted" dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyLine>No activity yet.</EmptyLine>
        )}
      </Card>
    </div>
  );
}
