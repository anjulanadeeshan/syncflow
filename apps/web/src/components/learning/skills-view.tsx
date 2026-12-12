'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Lightbulb, Plus, Target, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/dashboard/dashboard-parts';
import { useCachedResource } from '@/lib/dashboard/use-cached-resource';
import { createSkill, deleteSkill, getGapAnalysis, getSkill, listRoles, listSkills, setSkillLevel, updateSkill } from '@/lib/learning/api';
import { CATEGORY_LABELS, type GapAnalysis, type Skill, type SkillCategory } from '@/lib/learning/types';
import { cn } from '@/lib/ui/cn';
import { Dialog, ErrorBanner, Field, LevelDots, ProgressBar, errorMessage, fieldClass, formatDay } from './learning-ui';

const LEVEL_NAMES = ['', 'Beginner', 'Basic', 'Working', 'Strong', 'Expert'];

function AddSkillDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    try {
      await createSkill({
        name: text('name'),
        category: text('category') as SkillCategory,
        level: Number(text('level')),
        ...(text('targetLevel') ? { targetLevel: Number(text('targetLevel')) } : {}),
      });
      onSaved();
    } catch (caught) {
      setError(errorMessage(caught, 'Unable to add the skill.'));
    }
  }
  const levelOptions = [1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>{level} · {LEVEL_NAMES[level]}</option>);
  return (
    <Dialog title="Add a skill" description="Be honest: 1 is just starting, 5 is something you could teach." onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <ErrorBanner message={error} />
        <Field label="Skill"><input name="name" required maxLength={80} autoFocus className={fieldClass} placeholder="SQL" /></Field>
        <Field label="Category"><select name="category" defaultValue="LANGUAGE" className={fieldClass}>{Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Current level"><select name="level" defaultValue="2" className={fieldClass}>{levelOptions}</select></Field>
          <Field label="Target level"><select name="targetLevel" defaultValue="" className={fieldClass}><option value="">No target</option>{levelOptions}</select></Field>
        </div>
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary">Add skill</Button></div>
      </form>
    </Dialog>
  );
}

function SkillDialog({ skill, onClose, onSaved }: { skill: Skill; onClose: () => void; onSaved: () => void }) {
  const detail = useCachedResource(`learning:skill:${skill.id}`, () => getSkill(skill.id), 0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const current = detail.data?.skill ?? skill;

  async function changeLevel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      await setSkillLevel(skill.id, Number(form.get('level')), String(form.get('reason') ?? '').trim() || undefined);
      onSaved();
    } catch (caught) {
      setError(errorMessage(caught, 'Unable to change the level.'));
      setBusy(false);
    }
  }
  async function changeTarget(target: number | null) {
    setError('');
    try { await updateSkill(skill.id, { targetLevel: target }); onSaved(); } catch (caught) { setError(errorMessage(caught, 'Unable to change the target.')); }
  }
  async function remove() {
    if (!window.confirm(`Delete ${skill.name}? Its history is removed too.`)) return;
    try { await deleteSkill(skill.id); onSaved(); } catch (caught) { setError(errorMessage(caught, 'Unable to delete the skill.')); }
  }

  return (
    <Dialog title={skill.name} description={`${CATEGORY_LABELS[skill.category]} · ${current.evidenceCount} piece${current.evidenceCount === 1 ? '' : 's'} of evidence`} onClose={onClose}>
      <div className="space-y-5">
        <ErrorBanner message={error} />
        <form className="space-y-3" onSubmit={changeLevel}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Level"><select name="level" defaultValue={String(skill.level)} className={fieldClass}>{[1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>{level} · {LEVEL_NAMES[level]}</option>)}</select></Field>
            <Field label="Why? (optional)"><input name="reason" maxLength={300} className={fieldClass} placeholder="Finished the SQL course" /></Field>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs text-secondary">Target:
              <select aria-label="Target level" value={skill.targetLevel ?? ''} onChange={(event) => void changeTarget(event.target.value ? Number(event.target.value) : null)} className="rounded border border-line-strong bg-app px-1.5 py-1 text-xs">
                <option value="">none</option>{[1, 2, 3, 4, 5].filter((level) => level >= skill.level).map((level) => <option key={level} value={level}>{level}</option>)}
              </select>
            </span>
            <Button type="submit" variant="primary" disabled={busy}>Save level</Button>
          </div>
        </form>

        <section>
          <h3 className="text-sm font-medium">History</h3>
          {current.history?.length ? (
            <ol className="mt-2 space-y-1.5 text-xs">
              {[...current.history].reverse().map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-3"><span><span className="font-medium tabular-nums">Level {entry.level}</span> <span className="text-secondary">{entry.reason ?? ''}</span></span><span className="text-muted">{formatDay(entry.recordedAt.slice(0, 10))}</span></li>
              ))}
            </ol>
          ) : <p className="mt-2 text-xs text-muted">{detail.isLoading ? 'Loading…' : 'No history yet.'}</p>}
        </section>

        <section>
          <h3 className="text-sm font-medium">Evidence</h3>
          {current.courses.length + current.certificates.length === 0 ? <p className="mt-2 text-xs text-muted">Link this skill from a course or certificate to build evidence.</p> : (
            <ul className="mt-2 space-y-1 text-xs text-secondary">
              {current.courses.map((course) => <li key={course.id}>Course: {course.title}</li>)}
              {current.certificates.map((certificate) => <li key={certificate.id}>Certificate: {certificate.title}</li>)}
            </ul>
          )}
        </section>
        <div><Button variant="danger" onClick={() => void remove()}><Trash2 className="h-4 w-4" aria-hidden="true" />Delete skill</Button></div>
      </div>
    </Dialog>
  );
}

function GapPanel() {
  const roles = useCachedResource('learning:roles', listRoles, 300_000);
  const [role, setRole] = useState('');
  const [analysis, setAnalysis] = useState<GapAnalysis | null>(null);
  const [error, setError] = useState('');

  async function choose(slug: string) {
    setRole(slug);
    setError('');
    if (!slug) return setAnalysis(null);
    try { setAnalysis(await getGapAnalysis(slug)); } catch (caught) { setError(errorMessage(caught, 'Unable to analyse that role.')); }
  }

  return (
    <Card title="Target role gap check" action={<Target className="h-4 w-4 text-muted" aria-hidden="true" />}>
      <div className="space-y-4 p-4">
        <select aria-label="Target role" value={role} onChange={(event) => void choose(event.target.value)} className={`${fieldClass} mt-0`}>
          <option value="">Choose a role to compare against…</option>
          {roles.data?.roles.map((entry) => <option key={entry.slug} value={entry.slug}>{entry.name}</option>)}
        </select>
        <ErrorBanner message={error} />
        {analysis ? (
          <>
            <div><div className="flex justify-between text-xs text-secondary"><span>{analysis.metCount} of {analysis.total} requirements met</span><span className="tabular-nums">{analysis.percent}%</span></div><div className="mt-1"><ProgressBar percent={analysis.percent} label="Role readiness" /></div></div>
            <ul className="divide-y divide-line text-sm">
              {analysis.items.map((item) => (
                <li key={item.skill} className="flex items-center justify-between gap-3 py-2">
                  <span><span className={cn('mr-2 inline-block h-2 w-2 rounded-full', item.status === 'MET' ? 'bg-emerald-400' : item.status === 'BELOW' ? 'bg-amber-400' : 'bg-red-400')} aria-hidden="true" />{item.skill}</span>
                  <span className="text-right text-xs text-secondary">{item.status === 'MET' ? `Level ${item.current} ✓` : item.status === 'BELOW' ? `${item.current} → ${item.required}${item.hasActiveCourse ? ' · course in progress' : ''}` : `Missing · need ${item.required}`}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </Card>
  );
}

export function SkillsView() {
  const { data, error, isLoading, refresh } = useCachedResource('learning:skills', listSkills);
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<Skill | null>(null);

  const grouped = useMemo(() => {
    const groups = new Map<SkillCategory, Skill[]>();
    for (const skill of data?.skills ?? []) groups.set(skill.category, [...(groups.get(skill.category) ?? []), skill]);
    return [...groups.entries()];
  }, [data]);

  if (isLoading && !data) return <div className="rounded-md border border-line bg-surface p-5 text-secondary">Loading skills…</div>;
  if (error && !data) return <ErrorBanner message={error} />;

  return (
    <div className="space-y-5">
      <div><Button variant="primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden="true" />Add skill</Button></div>

      {data?.suggestions.length ? (
        <div className="rounded-md border border-line bg-surface p-4">
          <h2 className="flex items-center gap-2 text-sm font-medium"><Lightbulb className="h-4 w-4 text-amber-400" aria-hidden="true" />Suggested next steps</h2>
          <ul className="mt-2 space-y-1 text-sm text-secondary">{data.suggestions.map((suggestion) => <li key={suggestion.skillId}>{suggestion.message}</li>)}</ul>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          {grouped.length === 0 ? (
            <div className="rounded-md border border-dashed border-line-strong p-10 text-center">
              <h2 className="font-medium">No skills yet</h2>
              <p className="mt-1 text-sm text-secondary">Add the skills you have and the ones you want, then link courses and certificates as evidence.</p>
            </div>
          ) : grouped.map(([category, skills]) => (
            <Card key={category} title={CATEGORY_LABELS[category]} action={<span className="text-xs text-muted">{skills.length}</span>}>
              <ul className="divide-y divide-line">
                {skills.map((skill) => (
                  <li key={skill.id}>
                    <button type="button" onClick={() => setSelected(skill)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-left hover:bg-elevated">
                      <span className="min-w-0"><span className="block truncate text-sm font-medium">{skill.name}</span><span className="text-xs text-muted">{LEVEL_NAMES[skill.level]}{skill.evidenceCount ? ` · ${skill.evidenceCount} evidence` : ''}</span></span>
                      <LevelDots level={skill.level} target={skill.targetLevel} />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
        <GapPanel />
      </div>

      {adding ? <AddSkillDialog onClose={() => setAdding(false)} onSaved={() => { setAdding(false); void refresh(); }} /> : null}
      {selected ? <SkillDialog skill={selected} onClose={() => setSelected(null)} onSaved={() => { setSelected(null); void refresh(); }} /> : null}
    </div>
  );
}
