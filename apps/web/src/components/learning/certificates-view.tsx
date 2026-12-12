'use client';

import { useState, type FormEvent } from 'react';
import { AlertTriangle, Award, CheckCircle2, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCachedResource } from '@/lib/dashboard/use-cached-resource';
import { createCertificate, deleteCertificate, listCertificates, listCourses, listSkills, updateCertificate } from '@/lib/learning/api';
import { KIND_LABELS, type Certificate, type CertificateInput, type CertificateKind } from '@/lib/learning/types';
import { cn } from '@/lib/ui/cn';
import { Dialog, ErrorBanner, Field, errorMessage, fieldClass, formatDay } from './learning-ui';

function ExpiryBadge({ certificate }: { certificate: Certificate }) {
  if (certificate.expiryStatus === 'NONE') return null;
  const styles = {
    VALID: 'border-emerald-900/60 bg-emerald-950/30 text-emerald-300',
    EXPIRING_SOON: 'border-amber-900/60 bg-amber-950/30 text-amber-300',
    EXPIRED: 'border-red-900/60 bg-red-950/30 text-red-300',
  } as const;
  const label = { VALID: `Valid until ${formatDay(certificate.expiryDate)}`, EXPIRING_SOON: `Expires ${formatDay(certificate.expiryDate)}`, EXPIRED: `Expired ${formatDay(certificate.expiryDate)}` }[certificate.expiryStatus];
  const Icon = certificate.expiryStatus === 'VALID' ? CheckCircle2 : AlertTriangle;
  return <span className={cn('inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px]', styles[certificate.expiryStatus])}><Icon className="h-3 w-3" aria-hidden="true" />{label}</span>;
}

function CertificateDialog({ existing, onClose, onSaved }: { existing: Certificate | null; onClose: () => void; onSaved: () => void }) {
  const courses = useCachedResource('learning:courses:all', () => listCourses());
  const skills = useCachedResource('learning:skills', listSkills);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const linked = new Set(existing?.skills.map((skill) => skill.id));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    const input: CertificateInput = {
      title: text('title'),
      issuer: text('issuer'),
      kind: text('kind') as CertificateKind,
      issueDate: text('issueDate'),
      skillIds: form.getAll('skillIds').map(String),
      ...(existing
        ? { expiryDate: text('expiryDate') || null, credentialId: text('credentialId') || null, verifyUrl: text('verifyUrl') || null, courseId: text('courseId') || null, notes: text('notes') || null }
        : {
            ...(text('expiryDate') ? { expiryDate: text('expiryDate') } : {}),
            ...(text('credentialId') ? { credentialId: text('credentialId') } : {}),
            ...(text('verifyUrl') ? { verifyUrl: text('verifyUrl') } : {}),
            ...(text('courseId') ? { courseId: text('courseId') } : {}),
            ...(text('notes') ? { notes: text('notes') } : {}),
          }),
    };
    try {
      if (existing) await updateCertificate(existing.id, input);
      else await createCertificate(input);
      onSaved();
    } catch (caught) {
      setError(errorMessage(caught, 'Unable to save the certificate.'));
      setBusy(false);
    }
  }

  return (
    <Dialog title={existing ? 'Edit certificate' : 'Add a certificate'} description="Courses, exams, degree modules, workshops and awards." onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <ErrorBanner message={error} />
        <Field label="Title"><input name="title" required minLength={2} maxLength={200} defaultValue={existing?.title} autoFocus className={fieldClass} placeholder="Google Data Analytics Professional Certificate" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Issued by"><input name="issuer" required minLength={2} maxLength={120} defaultValue={existing?.issuer} className={fieldClass} placeholder="Coursera" /></Field>
          <Field label="Type"><select name="kind" defaultValue={existing?.kind ?? 'CERTIFICATE'} className={fieldClass}>{Object.entries(KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
          <Field label="Issue date"><input name="issueDate" type="date" required defaultValue={existing?.issueDate} className={fieldClass} /></Field>
          <Field label="Expiry date (optional)"><input name="expiryDate" type="date" defaultValue={existing?.expiryDate ?? ''} className={fieldClass} /></Field>
        </div>
        <Field label="Credential ID (optional)"><input name="credentialId" maxLength={200} defaultValue={existing?.credentialId ?? ''} className={fieldClass} /></Field>
        <Field label="Verification link (optional)" hint="The official Coursera, Credly or issuer page that proves it."><input name="verifyUrl" type="url" defaultValue={existing?.verifyUrl ?? ''} className={fieldClass} placeholder="https://" /></Field>
        <Field label="Related course (optional)">
          <select name="courseId" defaultValue={existing?.course?.id ?? ''} className={fieldClass}><option value="">None</option>{courses.data?.courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select>
        </Field>
        {skills.data?.skills.length ? (
          <fieldset>
            <legend className="text-sm font-medium">Skills it proves</legend>
            <div className="mt-2 flex flex-wrap gap-2">{skills.data.skills.map((skill) => <label key={skill.id} className="flex items-center gap-1.5 rounded-md border border-line px-2 py-1 text-xs"><input type="checkbox" name="skillIds" value={skill.id} defaultChecked={linked.has(skill.id)} />{skill.name}</label>)}</div>
          </fieldset>
        ) : null}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></div>
      </form>
    </Dialog>
  );
}

export function CertificatesView() {
  const { data, error, isLoading, refresh } = useCachedResource('learning:certificates', listCertificates);
  const [editing, setEditing] = useState<Certificate | 'new' | null>(null);
  const [actionError, setActionError] = useState('');

  async function remove(certificate: Certificate) {
    if (!window.confirm(`Delete “${certificate.title}”?`)) return;
    setActionError('');
    try { await deleteCertificate(certificate.id); await refresh(); } catch (caught) { setActionError(errorMessage(caught, 'Unable to delete the certificate.')); }
  }

  if (isLoading && !data) return <div className="rounded-md border border-line bg-surface p-5 text-secondary">Loading certificates…</div>;
  if (error && !data) return <ErrorBanner message={error} />;

  return (
    <div className="space-y-4">
      <div><Button variant="primary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" aria-hidden="true" />Add certificate</Button></div>
      <ErrorBanner message={actionError} />
      {data?.certificates.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.certificates.map((certificate) => (
            <li key={certificate.id} className="rounded-md border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-xs text-muted"><Award className="h-3.5 w-3.5" aria-hidden="true" />{KIND_LABELS[certificate.kind]} · {certificate.issuer}</p>
                  <h2 className="mt-1 font-medium">{certificate.title}</h2>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" aria-label={`Edit ${certificate.title}`} onClick={() => setEditing(certificate)} className="rounded p-1.5 text-muted hover:bg-elevated hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label={`Delete ${certificate.title}`} onClick={() => void remove(certificate)} className="rounded p-1.5 text-muted hover:bg-elevated hover:text-foreground"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
              <p className="mt-2 text-xs text-secondary">Issued {formatDay(certificate.issueDate)}{certificate.credentialId ? ` · ID ${certificate.credentialId}` : ''}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2"><ExpiryBadge certificate={certificate} />{certificate.course ? <span className="text-xs text-secondary">From {certificate.course.title}</span> : null}</div>
              {certificate.skills.length ? <p className="mt-2 flex flex-wrap gap-1.5">{certificate.skills.map((skill) => <span key={skill.id} className="rounded border border-line px-1.5 py-0.5 text-[11px] text-secondary">{skill.name}</span>)}</p> : null}
              {certificate.verifyUrl ? <a href={certificate.verifyUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm text-accent hover:underline"><ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />Verify</a> : null}
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-md border border-dashed border-line-strong p-10 text-center">
          <Award className="mx-auto h-5 w-5 text-muted" aria-hidden="true" />
          <h2 className="mt-3 font-medium">No certificates yet</h2>
          <p className="mt-1 text-sm text-secondary">Add a course certificate, exam result or award with its verification link.</p>
        </div>
      )}
      {editing ? <CertificateDialog existing={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void refresh(); }} /> : null}
    </div>
  );
}
