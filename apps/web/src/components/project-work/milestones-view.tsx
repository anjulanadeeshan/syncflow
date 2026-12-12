'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, ErrorBanner, Field, errorMessage, fieldClass, formatDay } from '@/components/learning/learning-ui';
import { createMilestone, deleteMilestone, listMilestones, updateMilestone } from '@/lib/project-work/api';
import type { Milestone, MilestoneState } from '@/lib/project-work/types';
import { cn } from '@/lib/ui/cn';
import { ProjectPage } from './project-page';

const BADGE: Record<MilestoneState, string> = {
  COMPLETED: 'border-emerald-900/60 bg-emerald-950/30 text-emerald-300',
  OVERDUE: 'border-red-900/60 bg-red-950/30 text-red-300',
  DUE_SOON: 'border-amber-900/60 bg-amber-950/30 text-amber-300',
  UPCOMING: 'border-line text-secondary',
};

export function countdownLabel(milestone: Pick<Milestone, 'state' | 'daysLeft'>): string {
  if (milestone.state === 'COMPLETED') return 'Done';
  if (milestone.daysLeft < 0) return `${-milestone.daysLeft} day${milestone.daysLeft === -1 ? '' : 's'} overdue`;
  if (milestone.daysLeft === 0) return 'Due today';
  return `${milestone.daysLeft} day${milestone.daysLeft === 1 ? '' : 's'} left`;
}

function MilestoneDialog({ existing, onClose, onSave }: { existing: Milestone | null; onClose: () => void; onSave: (input: { title: string; dueDate: string; description: string }) => Promise<void> }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      await onSave({ title: String(form.get('title')).trim(), dueDate: String(form.get('dueDate')), description: String(form.get('description') ?? '').trim() });
    } catch (caught) {
      setError(errorMessage(caught, 'Unable to save the milestone.'));
      setBusy(false);
    }
  }
  return (
    <Dialog title={existing ? 'Edit milestone' : 'Add a milestone'} description="A dated checkpoint: proposal, interim report, demo, submission." onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <ErrorBanner message={error} />
        <Field label="Title"><input name="title" required minLength={2} maxLength={160} autoFocus defaultValue={existing?.title} className={fieldClass} placeholder="Interim report" /></Field>
        <Field label="Due date"><input name="dueDate" type="date" required defaultValue={existing?.dueDate} className={fieldClass} /></Field>
        <Field label="Notes (optional)"><textarea name="description" rows={3} maxLength={5000} defaultValue={existing?.description ?? ''} className={fieldClass} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></div>
      </form>
    </Dialog>
  );
}

export function MilestonesView({ organizationId, projectId }: { organizationId: string; projectId: string }) {
  const [milestones, setMilestones] = useState<Milestone[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Milestone | 'new' | null>(null);

  const load = useCallback(async () => {
    try { setMilestones((await listMilestones(organizationId, projectId)).milestones); setError(''); }
    catch (caught) { setError(errorMessage(caught, 'Unable to load milestones.')); }
  }, [organizationId, projectId]);
  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  async function act(action: () => Promise<unknown>, fallback: string) {
    setError('');
    try { await action(); await load(); } catch (caught) { setError(errorMessage(caught, fallback)); }
  }

  const next = milestones?.find((milestone) => milestone.state !== 'COMPLETED');
  return (
    <ProjectPage organizationId={organizationId} projectId={projectId} tab="milestones" title="Milestones" description="Dated checkpoints with a countdown.">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="primary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" aria-hidden="true" />Add milestone</Button>
          {next ? <p className="text-sm text-secondary">Next: <span className="font-medium text-foreground">{next.title}</span> · {countdownLabel(next)}</p> : null}
        </div>
        <ErrorBanner message={error} />
        {milestones === null ? <p className="text-secondary">Loading milestones…</p> : milestones.length === 0 ? (
          <div className="rounded-md border border-dashed border-line-strong p-10 text-center">
            <h2 className="font-medium">No milestones yet</h2>
            <p className="mt-1 text-sm text-secondary">Add the dates that matter, such as the proposal, interim report and final submission.</p>
          </div>
        ) : (
          <ol className="divide-y divide-line rounded-md border border-line bg-surface">
            {milestones.map((milestone) => (
              <li key={milestone.id} className="flex items-center gap-3 px-4 py-3">
                <button type="button" role="checkbox" aria-checked={milestone.state === 'COMPLETED'} aria-label={`Mark ${milestone.title} ${milestone.state === 'COMPLETED' ? 'not done' : 'done'}`}
                  onClick={() => void act(() => updateMilestone(organizationId, projectId, milestone.id, { completed: milestone.state !== 'COMPLETED' }), 'Unable to update the milestone.')}
                  className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded border', milestone.state === 'COMPLETED' ? 'border-accent bg-accent text-white' : 'border-line-strong')}>
                  {milestone.state === 'COMPLETED' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={cn('truncate text-sm font-medium', milestone.state === 'COMPLETED' && 'text-muted line-through')}>{milestone.title}</p>
                  <p className="text-xs text-secondary">{formatDay(milestone.dueDate)}{milestone.description ? ` · ${milestone.description}` : ''}</p>
                </div>
                <span className={cn('shrink-0 rounded border px-2 py-0.5 text-xs', BADGE[milestone.state])}>{countdownLabel(milestone)}</span>
                <button type="button" aria-label={`Edit ${milestone.title}`} onClick={() => setEditing(milestone)} className="rounded p-1.5 text-muted hover:bg-elevated hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                <button type="button" aria-label={`Delete ${milestone.title}`} onClick={() => { if (window.confirm(`Delete “${milestone.title}”?`)) void act(() => deleteMilestone(organizationId, projectId, milestone.id), 'Unable to delete the milestone.'); }} className="rounded p-1.5 text-muted hover:bg-elevated hover:text-foreground"><Trash2 className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ol>
        )}
      </div>
      {editing ? (
        <MilestoneDialog existing={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onSave={async (input) => {
            if (editing === 'new') await createMilestone(organizationId, projectId, { title: input.title, dueDate: input.dueDate, ...(input.description ? { description: input.description } : {}) });
            else await updateMilestone(organizationId, projectId, editing.id, { title: input.title, dueDate: input.dueDate, description: input.description || null });
            setEditing(null);
            await load();
          }} />
      ) : null}
    </ProjectPage>
  );
}
