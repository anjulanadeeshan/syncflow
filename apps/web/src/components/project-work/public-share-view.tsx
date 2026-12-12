'use client';

import { useEffect, useState } from 'react';
import { ProgressBar, formatDay, formatMinutes } from '@/components/learning/learning-ui';
import { ApiError } from '@/lib/auth/api';
import { getPublicShare } from '@/lib/project-work/api';
import type { PublicShare } from '@/lib/project-work/types';
import { cn } from '@/lib/ui/cn';
import { countdownLabel } from './milestones-view';

/** The anonymous, read-only supervisor page. It uses no account and shows only what the API returns. */
export function PublicShareView({ token }: { token: string }) {
  const [data, setData] = useState<PublicShare | null>(null);
  const [missing, setMissing] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getPublicShare(token).then(
      (response) => { if (active) setData(response); },
      (caught) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 404) setMissing(true);
        else setFailed(true);
      },
    );
    return () => { active = false; };
  }, [token]);

  if (missing) return <Frame><h1 className="text-xl font-semibold">This link is not available</h1><p className="mt-2 text-secondary">It may have expired or been revoked. Ask the student for a new one.</p></Frame>;
  if (failed) return <Frame><h1 className="text-xl font-semibold">Something went wrong</h1><p className="mt-2 text-secondary">Please try again shortly.</p></Frame>;
  if (!data) return <Frame><p className="text-secondary">Loading…</p></Frame>;

  return (
    <Frame>
      <p className="text-sm text-secondary">Shared by {data.sharedBy} for {data.label} · read-only · expires {formatDay(data.expiresAt.slice(0, 10))}</p>
      <h1 className="mt-1 text-2xl font-semibold"><span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ backgroundColor: data.project.color }} aria-hidden="true" />{data.project.name}</h1>
      {data.project.description ? <p className="mt-2 whitespace-pre-wrap text-secondary">{data.project.description}</p> : null}

      <section aria-labelledby="progress" className="mt-6 rounded-md border border-line bg-surface p-4">
        <h2 id="progress" className="font-medium">Progress</h2>
        <p className="mb-2 text-sm text-secondary">{data.progress.done} of {data.progress.total} tasks done</p>
        <ProgressBar percent={data.progress.percent} label="Tasks completed" />
      </section>

      <section aria-labelledby="milestones" className="mt-4 rounded-md border border-line bg-surface">
        <h2 id="milestones" className="px-4 pt-4 font-medium">Milestones</h2>
        {data.milestones.length === 0 ? <p className="p-4 text-sm text-secondary">No milestones set.</p> : (
          <ol className="divide-y divide-line">
            {data.milestones.map((milestone, index) => (
              <li key={index} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0"><p className={cn('truncate text-sm font-medium', milestone.completed && 'text-muted line-through')}>{milestone.title}</p><p className="text-xs text-secondary">{formatDay(milestone.dueDate)}</p></div>
                <span className={cn('shrink-0 rounded border px-2 py-0.5 text-xs', milestone.state === 'OVERDUE' ? 'border-red-900/60 text-red-300' : milestone.state === 'COMPLETED' ? 'border-emerald-900/60 text-emerald-300' : 'border-line text-secondary')}>{countdownLabel(milestone)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {data.logbook ? (
        <section aria-labelledby="logbook" className="mt-4 space-y-3">
          <h2 id="logbook" className="font-medium">Weekly logbook</h2>
          {data.logbook.map((week) => (
            <article key={week.weekStart} className="rounded-md border border-line bg-surface p-4">
              <h3 className="text-sm font-medium">{formatDay(week.weekStart)} – {formatDay(week.weekEnd)}</h3>
              <p className="text-xs text-secondary">{week.tasksCompleted} task{week.tasksCompleted === 1 ? '' : 's'} done · {formatMinutes(week.timeMinutes)} logged</p>
              {week.reflection ? <p className="mt-2 whitespace-pre-wrap break-words text-sm text-secondary">{week.reflection}</p> : null}
            </article>
          ))}
        </section>
      ) : null}
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-3xl px-4 py-10">{children}<p className="mt-10 text-xs text-muted">SyncFlow · this page is private to people who have the link.</p></main>;
}
