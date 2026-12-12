'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Copy, Link2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, ErrorBanner, Field, errorMessage, fieldClass, formatDay } from '@/components/learning/learning-ui';
import { createShareLink, listShareLinks, revokeShareLink } from '@/lib/project-work/api';
import type { ShareLink } from '@/lib/project-work/types';
import { cn } from '@/lib/ui/cn';
import { ProjectPage } from './project-page';

const STATUS_STYLE: Record<ShareLink['status'], string> = {
  ACTIVE: 'border-emerald-900/60 bg-emerald-950/30 text-emerald-300',
  EXPIRED: 'border-line text-secondary',
  REVOKED: 'border-red-900/60 bg-red-950/30 text-red-300',
};

function CreateDialog({ onClose, onCreated, organizationId, projectId }: { onClose: () => void; onCreated: () => Promise<void>; organizationId: string; projectId: string }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      const link = await createShareLink(organizationId, projectId, {
        label: String(form.get('label')).trim(),
        expiresInDays: Number(form.get('days')),
        includeLogbook: form.get('logbook') === 'on',
      });
      setCreated(`${window.location.origin}/share/${link.token}`);
      await onCreated();
    } catch (caught) { setError(errorMessage(caught, 'Unable to create the link.')); }
    setBusy(false);
  }

  if (created) {
    return (
      <Dialog title="Link created" description="Copy it now. For your security it cannot be shown again; revoke it and make a new one if you lose it." onClose={onClose}>
        <div className="space-y-4">
          <input readOnly value={created} aria-label="Share link" onFocus={(event) => event.currentTarget.select()} className={fieldClass} />
          <div className="flex justify-end gap-2">
            <Button onClick={async () => { await navigator.clipboard.writeText(created); setCopied(true); }}><Copy className="h-4 w-4" aria-hidden="true" />{copied ? 'Copied' : 'Copy link'}</Button>
            <Button variant="primary" onClick={onClose}>Done</Button>
          </div>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title="Share with your supervisor" description="Anyone with the link can view this project's progress. They cannot edit anything or see other projects." onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <ErrorBanner message={error} />
        <Field label="Who is it for?"><input name="label" required maxLength={100} autoFocus className={fieldClass} placeholder="Dr Silva" /></Field>
        <Field label="Expires"><select name="days" defaultValue="30" className={fieldClass}>{[7, 14, 30, 60, 90].map((days) => <option key={days} value={days}>After {days} days</option>)}</select></Field>
        <label className="flex items-center gap-2 text-sm"><input name="logbook" type="checkbox" defaultChecked /> Include my weekly logbook (hours and reflections)</label>
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Creating…' : 'Create link'}</Button></div>
      </form>
    </Dialog>
  );
}

export function ShareView({ organizationId, projectId }: { organizationId: string; projectId: string }) {
  const [links, setLinks] = useState<ShareLink[] | null>(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try { setLinks((await listShareLinks(organizationId, projectId)).links); setError(''); }
    catch (caught) { setError(errorMessage(caught, 'Unable to load share links.')); }
  }, [organizationId, projectId]);
  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  return (
    <ProjectPage organizationId={organizationId} projectId={projectId} tab="share" title="Share" description="Give a supervisor a read-only view of this project.">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-sm text-secondary">A link shows progress, milestones and (optionally) your weekly logbook. It never shows comments, other projects or anyone&apos;s email, and you can revoke it at any time.</p>
          <Button variant="primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden="true" />New link</Button>
        </div>
        <ErrorBanner message={error} />
        {links === null ? <p className="text-secondary">Loading links…</p> : links.length === 0 ? (
          <div className="rounded-md border border-dashed border-line-strong p-10 text-center">
            <Link2 className="mx-auto h-6 w-6 text-muted" aria-hidden="true" />
            <h2 className="mt-2 font-medium">No share links yet</h2>
            <p className="mt-1 text-sm text-secondary">Create one to send your supervisor a live progress view.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-surface">
            {links.map((link) => (
              <li key={link.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{link.label}</p>
                  <p className="text-xs text-secondary">
                    Created {formatDay(link.createdAt.slice(0, 10))} · expires {formatDay(link.expiresAt.slice(0, 10))} · {link.viewCount} view{link.viewCount === 1 ? '' : 's'}
                    {link.lastViewedAt ? ` · last ${formatDay(link.lastViewedAt.slice(0, 10))}` : ''}{link.includeLogbook ? ' · with logbook' : ''}
                  </p>
                </div>
                <span className={cn('rounded border px-2 py-0.5 text-xs', STATUS_STYLE[link.status])}>{link.status.charAt(0) + link.status.slice(1).toLowerCase()}</span>
                {link.status === 'ACTIVE' ? (
                  <Button onClick={() => { if (window.confirm(`Revoke the link for “${link.label}”? It stops working immediately.`)) void revokeShareLink(organizationId, projectId, link.id).then(load, (caught) => setError(errorMessage(caught, 'Unable to revoke the link.'))); }}>Revoke</Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
      {creating ? <CreateDialog organizationId={organizationId} projectId={projectId} onClose={() => setCreating(false)} onCreated={load} /> : null}
    </ProjectPage>
  );
}
