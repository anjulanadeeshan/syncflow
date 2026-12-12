'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, ErrorBanner, Field, errorMessage, fieldClass, formatDay } from '@/components/learning/learning-ui';
import { createLink, createNote, deleteLink, deleteNote, listLinks, listNotes, updateNote } from '@/lib/project-work/api';
import type { LinkKind, ProjectLink, ProjectNote } from '@/lib/project-work/types';
import { ProjectPage } from './project-page';

const KINDS: { value: LinkKind; label: string }[] = [
  { value: 'PAPER', label: 'Paper' }, { value: 'REPOSITORY', label: 'Repository' }, { value: 'DOCS', label: 'Docs' }, { value: 'OTHER', label: 'Other' },
];

function NoteDialog({ existing, onClose, onSave }: { existing: ProjectNote | null; onClose: () => void; onSave: (input: { title: string; body: string }) => Promise<void> }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try { await onSave({ title: String(form.get('title')).trim(), body: String(form.get('body')) }); }
    catch (caught) { setError(errorMessage(caught, 'Unable to save the note.')); setBusy(false); }
  }
  return (
    <Dialog title={existing ? 'Edit note' : 'New note'} description="Meeting notes, research, ideas. Markdown is kept as you type it." onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <ErrorBanner message={error} />
        <Field label="Title"><input name="title" required maxLength={160} autoFocus defaultValue={existing?.title} className={fieldClass} placeholder="Supervisor meeting 3" /></Field>
        <Field label="Note"><textarea name="body" rows={10} maxLength={50000} defaultValue={existing?.body} className={`${fieldClass} font-mono text-sm`} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></div>
      </form>
    </Dialog>
  );
}

function LinkDialog({ onClose, onSave }: { onClose: () => void; onSave: (input: { title: string; url: string; kind: LinkKind; note: string }) => Promise<void> }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      await onSave({ title: String(form.get('title')).trim(), url: String(form.get('url')).trim(), kind: String(form.get('kind')) as LinkKind, note: String(form.get('note') ?? '').trim() });
    } catch (caught) { setError(errorMessage(caught, 'Unable to save the link.')); setBusy(false); }
  }
  return (
    <Dialog title="Add a link" description="A paper, repository or document. Only http and https links are accepted." onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <ErrorBanner message={error} />
        <Field label="Title"><input name="title" required maxLength={160} autoFocus className={fieldClass} /></Field>
        <Field label="URL"><input name="url" type="url" required maxLength={2000} className={fieldClass} placeholder="https://" /></Field>
        <Field label="Type"><select name="kind" defaultValue="PAPER" className={fieldClass}>{KINDS.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}</select></Field>
        <Field label="Why it matters (optional)"><input name="note" maxLength={500} className={fieldClass} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Add'}</Button></div>
      </form>
    </Dialog>
  );
}

export function NotesView({ organizationId, projectId }: { organizationId: string; projectId: string }) {
  const [notes, setNotes] = useState<ProjectNote[] | null>(null);
  const [links, setLinks] = useState<ProjectLink[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<ProjectNote | 'new' | null>(null);
  const [addingLink, setAddingLink] = useState(false);

  const load = useCallback(async () => {
    try {
      const [n, l] = await Promise.all([listNotes(organizationId, projectId), listLinks(organizationId, projectId)]);
      setNotes(n.notes); setLinks(l.links); setError('');
    } catch (caught) { setError(errorMessage(caught, 'Unable to load notes and links.')); }
  }, [organizationId, projectId]);
  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  async function act(action: () => Promise<unknown>, fallback: string) {
    setError('');
    try { await action(); await load(); } catch (caught) { setError(errorMessage(caught, fallback)); }
  }

  return (
    <ProjectPage organizationId={organizationId} projectId={projectId} tab="notes" title="Notes & links" description="Research notes and references kept next to the work.">
      <ErrorBanner message={error} />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="notes-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="notes-heading" className="font-medium">Notes</h2>
            <Button variant="primary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" aria-hidden="true" />New note</Button>
          </div>
          {notes === null ? <p className="text-secondary">Loading notes…</p> : notes.length === 0 ? (
            <div className="rounded-md border border-dashed border-line-strong p-10 text-center">
              <h3 className="font-medium">No notes yet</h3>
              <p className="mt-1 text-sm text-secondary">Capture meeting notes, reading notes and ideas here.</p>
            </div>
          ) : notes.map((note) => (
            <article key={note.id} className="rounded-md border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-medium">{note.title}</h3>
                  <p className="text-xs text-secondary">{note.authorName} · updated {formatDay(note.updatedAt.slice(0, 10))}{note.task ? ` · ${note.task.key}` : ''}</p>
                </div>
                {note.mine ? (
                  <div className="flex shrink-0">
                    <button type="button" aria-label={`Edit ${note.title}`} onClick={() => setEditing(note)} className="rounded p-1.5 text-muted hover:bg-elevated hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                    <button type="button" aria-label={`Delete ${note.title}`} onClick={() => { if (window.confirm(`Delete “${note.title}”?`)) void act(() => deleteNote(organizationId, projectId, note.id), 'Unable to delete the note.'); }} className="rounded p-1.5 text-muted hover:bg-elevated hover:text-foreground"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                ) : null}
              </div>
              {/* Rendered as plain text on purpose: no HTML or script from a note is ever interpreted. */}
              <p className="mt-3 whitespace-pre-wrap break-words text-sm text-secondary">{note.body}</p>
            </article>
          ))}
        </section>

        <section aria-labelledby="links-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="links-heading" className="font-medium">Links</h2>
            <Button onClick={() => setAddingLink(true)}><Plus className="h-4 w-4" aria-hidden="true" />Add</Button>
          </div>
          {links === null ? <p className="text-secondary">Loading links…</p> : links.length === 0 ? (
            <p className="rounded-md border border-dashed border-line-strong p-4 text-sm text-secondary">No links yet. Add papers, repositories and docs.</p>
          ) : (
            <ul className="divide-y divide-line rounded-md border border-line bg-surface">
              {links.map((link) => (
                <li key={link.id} className="flex items-start gap-2 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <a href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 text-sm font-medium hover:underline">
                      <span className="truncate">{link.title}</span><ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                    <p className="text-xs text-secondary">{KINDS.find((kind) => kind.value === link.kind)?.label}{link.note ? ` · ${link.note}` : ''}</p>
                  </div>
                  <button type="button" aria-label={`Remove ${link.title}`} onClick={() => void act(() => deleteLink(organizationId, projectId, link.id), 'Unable to remove the link.')} className="rounded p-1.5 text-muted hover:bg-elevated hover:text-foreground"><Trash2 className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {editing ? (
        <NoteDialog existing={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onSave={async (input) => {
            if (editing === 'new') await createNote(organizationId, projectId, input);
            else await updateNote(organizationId, projectId, editing.id, input);
            setEditing(null);
            await load();
          }} />
      ) : null}
      {addingLink ? (
        <LinkDialog onClose={() => setAddingLink(false)}
          onSave={async (input) => {
            await createLink(organizationId, projectId, { title: input.title, url: input.url, kind: input.kind, ...(input.note ? { note: input.note } : {}) });
            setAddingLink(false);
            await load();
          }} />
      ) : null}
    </ProjectPage>
  );
}
