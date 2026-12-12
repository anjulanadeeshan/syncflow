'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Play, Square, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorBanner, Field, errorMessage, fieldClass, formatDay, formatMinutes } from '@/components/learning/learning-ui';
import { deleteTime, getTimeWeek, logTime, startTimer, stopTimer } from '@/lib/project-work/api';
import { listTasks } from '@/lib/tasks/api';
import type { TimeEntry, TimeWeek } from '@/lib/project-work/types';
import { ProjectPage } from './project-page';

export function shiftWeek(weekStart: string, weeks: number): string {
  const date = new Date(`${weekStart}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + weeks * 7);
  return date.toISOString().slice(0, 10);
}

function clock(startedAt: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
}

export function TimeView({ organizationId, projectId }: { organizationId: string; projectId: string }) {
  const [week, setWeek] = useState<TimeWeek | null>(null);
  const [weekStart, setWeekStart] = useState<string | undefined>(undefined);
  const [tasks, setTasks] = useState<Array<{ id: string; label: string }>>([]);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (target?: string) => {
    try { setWeek(await getTimeWeek(organizationId, projectId, target)); setError(''); }
    catch (caught) { setError(errorMessage(caught, 'Unable to load your time.')); }
  }, [organizationId, projectId]);

  useEffect(() => { queueMicrotask(() => void load(weekStart)); }, [load, weekStart]);
  useEffect(() => {
    listTasks(organizationId, projectId, { limit: 100 }).then(
      (response) => setTasks(response.tasks.map((task) => ({ id: task.id, label: `${response.project.key}-${task.number} ${task.title}` }))),
      () => undefined,
    );
  }, [organizationId, projectId]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function act(action: () => Promise<unknown>, fallback: string) {
    setBusy(true);
    setError('');
    try { await action(); await load(weekStart); } catch (caught) { setError(errorMessage(caught, fallback)); } finally { setBusy(false); }
  }

  const running: TimeEntry | undefined = week?.entries.find((entry) => entry.running);
  const maxDay = Math.max(60, ...(week?.byDay.map((day) => day.minutes) ?? [0]));

  function onStart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const taskId = String(form.get('taskId') ?? '');
    const note = String(form.get('note') ?? '').trim();
    void act(() => startTimer(organizationId, projectId, { ...(taskId ? { taskId } : {}), ...(note ? { note } : {}) }), 'Unable to start the timer.');
  }
  function onManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const taskId = String(data.get('taskId') ?? '');
    const note = String(data.get('note') ?? '').trim();
    void act(async () => {
      await logTime(organizationId, projectId, {
        minutes: Number(data.get('minutes')),
        ...(data.get('workedOn') ? { workedOn: String(data.get('workedOn')) } : {}),
        ...(taskId ? { taskId } : {}),
        ...(note ? { note } : {}),
      });
      form.reset();
    }, 'Unable to log the time.');
  }

  const taskOptions = (
    <select name="taskId" defaultValue="" className={fieldClass}>
      <option value="">No task</option>
      {tasks.map((task) => <option key={task.id} value={task.id}>{task.label}</option>)}
    </select>
  );

  return (
    <ProjectPage organizationId={organizationId} projectId={projectId} tab="time" title="Time" description="Your own time on this project. Other members cannot see it.">
      <div className="space-y-5">
        <ErrorBanner message={error} />
        <section className="rounded-md border border-line bg-surface p-4" aria-label="Timer">
          {running ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-muted">Timer running{running.task ? ` · ${running.project.key}-${running.task.number} ${running.task.title}` : ''}</p>
                <p className="font-mono text-3xl tabular-nums" role="timer" aria-live="off">{clock(running.timerStartedAt!, now)}</p>
              </div>
              <Button variant="primary" disabled={busy} onClick={() => void act(() => stopTimer(organizationId, projectId, running.id), 'Unable to stop the timer.')}><Square className="h-4 w-4" aria-hidden="true" />Stop</Button>
            </div>
          ) : (
            <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end" onSubmit={onStart}>
              <Field label="Task (optional)">{taskOptions}</Field>
              <Field label="Note (optional)"><input name="note" maxLength={500} className={fieldClass} placeholder="What are you working on?" /></Field>
              <Button type="submit" variant="primary" disabled={busy}><Play className="h-4 w-4" aria-hidden="true" />Start timer</Button>
            </form>
          )}
        </section>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Previous week" onClick={() => week && setWeekStart(shiftWeek(week.weekStart, -1))} className="rounded p-1.5 hover:bg-elevated"><ChevronLeft className="h-4 w-4" /></button>
            <span className="min-w-40 text-center text-sm font-medium">{week ? `Week of ${formatDay(week.weekStart)}` : 'Loading…'}</span>
            <button type="button" aria-label="Next week" onClick={() => week && setWeekStart(shiftWeek(week.weekStart, 1))} className="rounded p-1.5 hover:bg-elevated"><ChevronRight className="h-4 w-4" /></button>
            {weekStart ? <Button size="sm" onClick={() => setWeekStart(undefined)}>This week</Button> : null}
          </div>
          {week ? <p className="text-sm text-secondary"><span className="font-semibold text-foreground">{formatMinutes(week.totalMinutes)}</span> this week · {formatMinutes(week.projectTotalMinutes)} all time</p> : null}
        </div>

        {week ? (
          <>
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-md border border-line bg-surface p-4" aria-label="Time by day">
                <div className="flex h-28 items-end gap-2">
                  {week.byDay.map((day) => (
                    <div key={day.date} className="flex flex-1 flex-col items-center gap-1" title={`${day.date}: ${formatMinutes(day.minutes)}`}>
                      <div className="flex h-20 w-full items-end"><div className={day.minutes ? 'w-full rounded-sm bg-accent' : 'w-full rounded-sm bg-line'} style={{ height: day.minutes ? `${Math.max(8, (day.minutes / maxDay) * 100)}%` : '3px' }} /></div>
                      <span className="text-[11px] text-muted">{new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short' })}</span>
                    </div>
                  ))}
                </div>
              </section>
              <section className="rounded-md border border-line bg-surface p-4" aria-label="Time by task">
                {week.byTask.length ? (
                  <ul className="space-y-2 text-sm">{week.byTask.map((row) => <li key={row.taskId ?? 'none'} className="flex justify-between gap-3"><span className="truncate">{row.label}</span><span className="tabular-nums text-secondary">{formatMinutes(row.minutes)}</span></li>)}</ul>
                ) : <p className="text-sm text-secondary">No time logged this week.</p>}
              </section>
            </div>

            <section className="rounded-md border border-line bg-surface p-4" aria-label="Log time manually">
              <h2 className="text-sm font-medium">Log time by hand</h2>
              <form className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[8rem_9rem_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end" onSubmit={onManual}>
                <Field label="Minutes"><input name="minutes" type="number" required min={1} max={1440} defaultValue={30} className={fieldClass} /></Field>
                <Field label="Date"><input name="workedOn" type="date" className={fieldClass} /></Field>
                <Field label="Task">{taskOptions}</Field>
                <Field label="Note"><input name="note" maxLength={500} className={fieldClass} /></Field>
                <Button type="submit" disabled={busy}>Log</Button>
              </form>
            </section>

            <section className="rounded-md border border-line bg-surface" aria-label="Entries">
              {week.entries.length ? (
                <ul className="divide-y divide-line">
                  {week.entries.map((entry) => (
                    <li key={entry.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                      <span className="min-w-0 truncate"><span className="font-medium">{formatMinutes(entry.minutes)}</span> <span className="text-secondary">{entry.task ? `${entry.project.key}-${entry.task.number} ${entry.task.title}` : 'No task'}{entry.note ? ` — ${entry.note}` : ''}</span></span>
                      <span className="flex shrink-0 items-center gap-2 text-xs text-muted">{entry.running ? 'running' : formatDay(entry.workedOn)}
                        {!entry.running ? <button type="button" aria-label="Delete entry" disabled={busy} onClick={() => void act(() => deleteTime(organizationId, projectId, entry.id), 'Unable to delete the entry.')} className="rounded p-1 hover:bg-elevated hover:text-foreground"><Trash2 className="h-3.5 w-3.5" /></button> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="px-4 py-6 text-center text-sm text-secondary">Nothing logged this week.</p>}
            </section>
          </>
        ) : null}
      </div>
    </ProjectPage>
  );
}
