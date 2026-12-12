'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ExternalLink, Plus, Trash2, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  addModule, deleteCourse, deleteModule, getCourse, listSkills, setModuleCompleted, setSkillLevel, updateCourse,
} from '@/lib/learning/api';
import { PROVIDER_LABELS, STATUS_LABELS, type Course, type CourseProvider, type CourseStatus, type Skill } from '@/lib/learning/types';
import { Card } from '@/components/dashboard/dashboard-parts';
import { ErrorBanner, Field, ProgressBar, errorMessage, fieldClass, formatDay, formatMinutes } from './learning-ui';

const isoDate = (value: string | null) => value ?? '';

export function CourseDetail({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [course, setCourse] = useState<Course | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [newModule, setNewModule] = useState('');
  const [levelUps, setLevelUps] = useState<Skill[]>([]);

  const load = useCallback(async () => {
    try {
      const [courseResponse, skillResponse] = await Promise.all([getCourse(courseId), listSkills()]);
      setCourse(courseResponse.course);
      setSkills(skillResponse.skills);
    } catch (caught) {
      setError(errorMessage(caught, 'Unable to load the course.'));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true);
    setError('');
    try { await action(); } catch (caught) { setError(errorMessage(caught, fallback)); } finally { setBusy(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!course) return;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    const skillIds = form.getAll('skillIds').map(String);
    setSaved(false);
    await run(async () => {
      const wasCompleted = course.status === 'COMPLETED';
      const nextStatus = text('status') as CourseStatus;
      const response = await updateCourse(course.id, {
        title: text('title'),
        provider: text('provider') as CourseProvider,
        status: nextStatus,
        url: text('url') || null,
        startDate: text('startDate') || null,
        targetDate: text('targetDate') || null,
        estimatedHours: text('estimatedHours') ? Number(text('estimatedHours')) : null,
        notes: text('notes') || null,
        skillIds,
        ...(course.moduleCount === 0 && text('progressPercent') ? { progressPercent: Number(text('progressPercent')) } : {}),
      });
      setCourse(response.course);
      setSaved(true);
      // Finishing a course is the moment to bump the skills it taught.
      if (!wasCompleted && nextStatus === 'COMPLETED') {
        setLevelUps(skills.filter((skill) => skillIds.includes(skill.id) && skill.level < 5));
      }
    }, 'Unable to save the course.');
  }

  async function levelUp(skill: Skill) {
    await run(async () => {
      await setSkillLevel(skill.id, skill.level + 1, `Completed ${course?.title ?? 'a course'}`);
      setLevelUps((current) => current.filter((entry) => entry.id !== skill.id));
      setSkills((await listSkills()).skills);
    }, 'Unable to update the skill.');
  }

  async function removeCourse() {
    if (!course || !window.confirm(`Delete “${course.title}”? Study sessions stay in your log.`)) return;
    await run(async () => {
      await deleteCourse(course.id);
      router.replace('/learning');
    }, 'Unable to delete the course.');
  }

  if (loading) return <div className="rounded-md border border-line bg-surface p-5 text-secondary">Loading course…</div>;
  if (!course) return <ErrorBanner message={error || 'Course not found.'} />;

  const linkedIds = new Set(course.skills.map((skill) => skill.id));

  return (
    <div className="space-y-5">
      <Link href="/learning" className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-foreground"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to learning</Link>
      <ErrorBanner message={error} />

      {levelUps.length ? (
        <div className="rounded-md border border-emerald-900/60 bg-emerald-950/30 p-4 text-sm text-emerald-200" role="status">
          <p className="font-medium">Course completed. Did these skills improve?</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {levelUps.map((skill) => (
              <li key={skill.id}>
                <Button size="sm" disabled={busy} onClick={() => void levelUp(skill)}><TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />{skill.name}: {skill.level} → {skill.level + 1}</Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Card title="Progress">
        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between text-sm"><span>{STATUS_LABELS[course.status]} · {PROVIDER_LABELS[course.provider]}</span><span className="tabular-nums">{course.progressPercent}%</span></div>
          <ProgressBar percent={course.progressPercent} label="Course progress" />
          <p className="text-xs text-secondary">{formatMinutes(course.loggedMinutes)} studied{course.estimatedHours ? ` of about ${course.estimatedHours} h` : ''}{course.completedAt ? ` · completed ${formatDay(course.completedAt.slice(0, 10))}` : ''}</p>
          {course.url ? <a href={course.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline"><ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />Open course</a> : null}
        </div>
      </Card>

      <Card title="Modules" action={<span className="text-xs text-muted">{course.modulesDone}/{course.moduleCount}</span>}>
        {course.modules.length ? (
          <ul className="divide-y divide-line">
            {course.modules.map((module) => (
              <li key={module.id} className="flex items-center gap-3 px-4 py-2.5">
                <input type="checkbox" id={`module-${module.id}`} checked={Boolean(module.completedAt)} disabled={busy} onChange={(event) => void run(async () => setCourse((await setModuleCompleted(course.id, module.id, event.target.checked)).course), 'Unable to update the module.')} />
                <label htmlFor={`module-${module.id}`} className={`min-w-0 flex-1 truncate text-sm ${module.completedAt ? 'text-muted line-through' : ''}`}>{module.title}</label>
                <button type="button" aria-label={`Delete ${module.title}`} disabled={busy} onClick={() => void run(async () => setCourse((await deleteModule(course.id, module.id)).course), 'Unable to delete the module.')} className="rounded p-1 text-muted hover:bg-elevated hover:text-foreground"><Trash2 className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-4 text-sm text-secondary">No modules. Add weeks or lessons to track progress automatically.</p>
        )}
        <form className="flex gap-2 border-t border-line p-3" onSubmit={(event) => { event.preventDefault(); const title = newModule.trim(); if (!title) return; void run(async () => { setCourse((await addModule(course.id, title)).course); setNewModule(''); }, 'Unable to add the module.'); }}>
          <input value={newModule} onChange={(event) => setNewModule(event.target.value)} maxLength={200} placeholder="Add a module, e.g. Week 3" aria-label="New module title" className={`${fieldClass} mt-0`} />
          <Button type="submit" disabled={busy || !newModule.trim()}><Plus className="h-4 w-4" aria-hidden="true" />Add</Button>
        </form>
      </Card>

      <Card title="Details">
        <form className="space-y-4 p-4" onSubmit={save} key={course.updatedAt}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title"><input name="title" required minLength={2} maxLength={200} defaultValue={course.title} className={fieldClass} /></Field>
            <Field label="Link"><input name="url" type="url" defaultValue={course.url ?? ''} className={fieldClass} /></Field>
            <Field label="Provider"><select name="provider" defaultValue={course.provider} className={fieldClass}>{Object.entries(PROVIDER_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
            <Field label="Status"><select name="status" defaultValue={course.status} className={fieldClass}>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
            <Field label="Start date"><input name="startDate" type="date" defaultValue={isoDate(course.startDate)} className={fieldClass} /></Field>
            <Field label="Target date"><input name="targetDate" type="date" defaultValue={isoDate(course.targetDate)} className={fieldClass} /></Field>
            <Field label="Estimated hours"><input name="estimatedHours" type="number" min={1} max={5000} defaultValue={course.estimatedHours ?? ''} className={fieldClass} /></Field>
            {course.moduleCount === 0 ? <Field label="Progress %"><input name="progressPercent" type="number" min={0} max={100} defaultValue={course.progressPercent} className={fieldClass} /></Field> : null}
          </div>
          <fieldset>
            <legend className="text-sm font-medium">Skills this course builds</legend>
            {skills.length ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <label key={skill.id} className="flex items-center gap-1.5 rounded-md border border-line px-2 py-1 text-xs"><input type="checkbox" name="skillIds" value={skill.id} defaultChecked={linkedIds.has(skill.id)} />{skill.name}</label>
                ))}
              </div>
            ) : <p className="mt-1 text-xs text-muted">No skills yet. <Link href="/skills" className="text-accent hover:underline">Add skills</Link> to link them here.</p>}
          </fieldset>
          <Field label="Notes"><textarea name="notes" rows={5} maxLength={10000} defaultValue={course.notes ?? ''} className={fieldClass} placeholder="Key takeaways" /></Field>
          <div className="flex items-center justify-between">
            <Button type="button" variant="danger" onClick={() => void removeCourse()} disabled={busy}>Delete course</Button>
            <span className="flex items-center gap-3">{saved ? <span className="text-xs text-emerald-300" role="status">Saved</span> : null}<Button type="submit" variant="primary" disabled={busy}>Save changes</Button></span>
          </div>
        </form>
      </Card>
    </div>
  );
}
