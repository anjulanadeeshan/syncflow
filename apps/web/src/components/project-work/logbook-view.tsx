'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, ClipboardCopy, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorBanner, errorMessage, fieldClass, formatDay, formatMinutes } from '@/components/learning/learning-ui';
import { getLogbookWeek, listLogbookWeeks, saveReflection } from '@/lib/project-work/api';
import type { LogbookWeek, LogbookWeekSummary } from '@/lib/project-work/types';
import { cn } from '@/lib/ui/cn';
import { ProjectPage } from './project-page';

/** A week as Markdown, ready to paste into a supervisor logbook or an email. */
export function weekToMarkdown(week: LogbookWeek): string {
  const lines = [
    `# ${week.project?.name ?? 'Project'} logbook`,
    `Week of ${week.weekStart} to ${week.weekEnd}`,
    '',
    `**Time logged:** ${formatMinutes(week.timeMinutes)}`,
    `**Tasks completed:** ${week.tasksCompleted.length}`,
    '',
    '## Completed',
    ...(week.tasksCompleted.length ? week.tasksCompleted.map((task) => `- ${task.key} ${task.title}`) : ['- Nothing completed']),
    '',
    '## Milestones',
    ...(week.milestones.length ? week.milestones.map((milestone) => `- [${milestone.completed ? 'x' : ' '}] ${milestone.title} (due ${milestone.dueDate})`) : ['- None this week']),
    '',
    '## Reflection',
    week.reflection.trim() || '_No reflection written._',
    '',
  ];
  return lines.join('\n');
}

export function LogbookView({ organizationId, projectId }: { organizationId: string; projectId: string }) {
  const [weeks, setWeeks] = useState<LogbookWeekSummary[] | null>(null);
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [week, setWeek] = useState<LogbookWeek | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'copied'>('idle');

  const loadWeeks = useCallback(async () => {
    try { setWeeks((await listLogbookWeeks(organizationId, projectId)).weeks); }
    catch (caught) { setError(errorMessage(caught, 'Unable to load the logbook.')); }
  }, [organizationId, projectId]);

  const loadWeek = useCallback(async (target?: string) => {
    try {
      const response = await getLogbookWeek(organizationId, projectId, target);
      setWeek(response);
      setDraft(response.reflection);
      setStatus('idle');
      setError('');
    } catch (caught) { setError(errorMessage(caught, 'Unable to load that week.')); }
  }, [organizationId, projectId]);

  useEffect(() => { queueMicrotask(() => void loadWeeks()); }, [loadWeeks]);
  useEffect(() => { queueMicrotask(() => void loadWeek(selected)); }, [loadWeek, selected]);

  async function save() {
    if (!week) return;
    setStatus('saving');
    try {
      await saveReflection(organizationId, projectId, week.weekStart, draft.trim());
      setWeek({ ...week, reflection: draft.trim() });
      setStatus('saved');
      void loadWeeks();
    } catch (caught) { setError(errorMessage(caught, 'Unable to save the reflection.')); setStatus('idle'); }
  }

  const exportable = week ? { ...week, reflection: draft } : null;
  async function copy() {
    if (!exportable) return;
    await navigator.clipboard.writeText(weekToMarkdown(exportable));
    setStatus('copied');
  }
  function download() {
    if (!exportable) return;
    const url = URL.createObjectURL(new Blob([weekToMarkdown(exportable)], { type: 'text/markdown' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `logbook-${exportable.weekStart}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const dirty = week !== null && draft.trim() !== week.reflection;
  const currentWeek = weeks?.[0]?.weekStart;

  return (
    <ProjectPage organizationId={organizationId} projectId={projectId} tab="logbook" title="Logbook" description="A weekly summary built from your work, plus your own reflection.">
      <div className="grid gap-5 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="Weeks" className="space-y-1">
          {weeks === null ? <p className="text-sm text-secondary">Loading…</p> : weeks.map((entry) => {
            const active = (selected ?? currentWeek) === entry.weekStart;
            return (
              <button key={entry.weekStart} type="button" aria-current={active ? 'true' : undefined} onClick={() => setSelected(entry.weekStart === currentWeek ? undefined : entry.weekStart)}
                className={cn('block w-full rounded-md px-3 py-2 text-left text-sm', active ? 'bg-elevated' : 'hover:bg-elevated')}>
                <span className="flex items-center justify-between gap-2"><span className="font-medium">{formatDay(entry.weekStart)}</span>{entry.hasReflection ? <Check className="h-3.5 w-3.5 text-emerald-400" aria-label="Reflection written" /> : null}</span>
                <span className="text-xs text-secondary">{formatMinutes(entry.timeMinutes)} · {entry.tasksCompleted} done</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-4">
          <ErrorBanner message={error} />
          {!week ? <p className="text-secondary">Loading week…</p> : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">{formatDay(week.weekStart)} – {formatDay(week.weekEnd)}</h2>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => void copy()}><ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />{status === 'copied' ? 'Copied' : 'Copy Markdown'}</Button>
                  <Button size="sm" onClick={download}><Download className="h-3.5 w-3.5" aria-hidden="true" />Download .md</Button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                {[['Time logged', formatMinutes(week.timeMinutes)], ['Tasks completed', String(week.tasksCompleted.length)], ['Tasks added', String(week.tasksCreated)]].map(([label, value]) => (
                  <div key={label} className="rounded-md border border-line bg-surface p-3"><p className="text-xl font-semibold tabular-nums">{value}</p><p className="text-xs text-muted">{label}</p></div>
                ))}
              </div>

              <section className="rounded-md border border-line bg-surface p-4">
                <h3 className="text-sm font-medium">Completed</h3>
                {week.tasksCompleted.length ? <ul className="mt-2 space-y-1 text-sm">{week.tasksCompleted.map((task) => <li key={task.id}><span className="text-muted">{task.key}</span> {task.title}</li>)}</ul> : <p className="mt-2 text-sm text-secondary">Nothing completed this week.</p>}
                <h3 className="mt-4 text-sm font-medium">Milestones</h3>
                {week.milestones.length ? <ul className="mt-2 space-y-1 text-sm">{week.milestones.map((milestone) => <li key={milestone.id}>{milestone.completed ? '✓' : '○'} {milestone.title} <span className="text-muted">· due {formatDay(milestone.dueDate)}</span></li>)}</ul> : <p className="mt-2 text-sm text-secondary">No milestones this week.</p>}
              </section>

              <section className="rounded-md border border-line bg-surface p-4">
                <label htmlFor="reflection" className="text-sm font-medium">Reflection</label>
                <textarea id="reflection" rows={7} maxLength={10000} value={draft} onChange={(event) => { setDraft(event.target.value); setStatus('idle'); }} className={fieldClass}
                  placeholder="What went well, what blocked you, what will you do next week?" />
                <div className="mt-3 flex items-center justify-end gap-3">
                  {status === 'saved' && !dirty ? <span className="text-xs text-emerald-300" role="status">Saved</span> : null}
                  <Button variant="primary" disabled={!dirty || status === 'saving'} onClick={() => void save()}>{status === 'saving' ? 'Saving…' : 'Save reflection'}</Button>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </ProjectPage>
  );
}
