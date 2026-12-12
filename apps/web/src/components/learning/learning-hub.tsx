'use client';

import Link from 'next/link';
import { useCallback, useState, type FormEvent } from 'react';
import { Award, BookOpen, Clock, Flame, Plus, Target, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCachedResource } from '@/lib/dashboard/use-cached-resource';
import {
  createCourse, createGoal, deleteGoal, deleteStudySession, getLearningSummary, listCourses, listStudySessions, logStudySession,
} from '@/lib/learning/api';
import { PROVIDER_LABELS, STATUS_LABELS, type Course, type CourseProvider, type CourseStatus, type GoalType } from '@/lib/learning/types';
import { cn } from '@/lib/ui/cn';
import { Card } from '@/components/dashboard/dashboard-parts';
import { Dialog, ErrorBanner, Field, ProgressBar, errorMessage, fieldClass, formatDay, formatMinutes } from './learning-ui';

const FILTERS: Array<{ label: string; value: CourseStatus | undefined }> = [
  { label: 'All', value: undefined },
  { label: 'In progress', value: 'IN_PROGRESS' },
  { label: 'Planned', value: 'PLANNED' },
  { label: 'Completed', value: 'COMPLETED' },
];

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Flame; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-md border border-line bg-surface p-4">
      <div className="flex items-center justify-between text-xs text-muted"><span>{label}</span><Icon className="h-4 w-4" aria-hidden="true" /></div>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-secondary">{hint}</p> : null}
    </div>
  );
}

function StudyChart({ days }: { days: Array<{ date: string; minutes: number }> }) {
  const max = Math.max(30, ...days.map((day) => day.minutes));
  return (
    <div className="p-4">
      <div className="flex h-24 items-end gap-0.5" role="img" aria-label="Study minutes per day over the last 28 days">
        {days.map((day) => (
          <div key={day.date} title={`${day.date}: ${formatMinutes(day.minutes)}`} className="flex h-full flex-1 items-end">
            <div className={cn('w-full rounded-sm', day.minutes ? 'bg-accent' : 'bg-line')} style={{ height: day.minutes ? `${Math.max(8, (day.minutes / max) * 100)}%` : '3px' }} />
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Last 28 days</p>
    </div>
  );
}

function AddCourseDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    const modules = text('modules').split('\n').map((line) => line.trim()).filter(Boolean);
    try {
      await createCourse({
        title: text('title'),
        provider: text('provider') as CourseProvider,
        status: text('status') as CourseStatus,
        ...(text('url') ? { url: text('url') } : {}),
        ...(text('targetDate') ? { targetDate: text('targetDate') } : {}),
        ...(text('estimatedHours') ? { estimatedHours: Number(text('estimatedHours')) } : {}),
        ...(modules.length ? { modules } : {}),
      });
      onCreated();
    } catch (caught) {
      setError(errorMessage(caught, 'Unable to add the course.'));
      setBusy(false);
    }
  }
  return (
    <Dialog title="Add a course" description="Track anything you are studying: a Coursera specialisation, a book, a university module." onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <ErrorBanner message={error} />
        <Field label="Title"><input name="title" required minLength={2} maxLength={200} autoFocus className={fieldClass} placeholder="Google Data Analytics" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Provider">
            <select name="provider" defaultValue="COURSERA" className={fieldClass}>{Object.entries(PROVIDER_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </Field>
          <Field label="Status">
            <select name="status" defaultValue="IN_PROGRESS" className={fieldClass}>{(['PLANNED', 'IN_PROGRESS', 'COMPLETED'] as const).map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}</select>
          </Field>
        </div>
        <Field label="Course link (optional)"><input name="url" type="url" className={fieldClass} placeholder="https://www.coursera.org/…" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Target date"><input name="targetDate" type="date" className={fieldClass} /></Field>
          <Field label="Estimated hours"><input name="estimatedHours" type="number" min={1} max={5000} className={fieldClass} /></Field>
        </div>
        <Field label="Modules (one per line, optional)" hint="Weeks or lessons you can tick off. Progress follows them.">
          <textarea name="modules" rows={4} className={fieldClass} placeholder={'Week 1: Foundations\nWeek 2: Ask questions'} />
        </Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Adding…' : 'Add course'}</Button></div>
      </form>
    </Dialog>
  );
}

function LogStudyDialog({ courses, today, onClose, onLogged }: { courses: Course[]; today: string; onClose: () => void; onLogged: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    try {
      await logStudySession({
        minutes: Number(text('minutes')),
        studiedOn: text('studiedOn') || undefined,
        ...(text('courseId') ? { courseId: text('courseId') } : {}),
        ...(text('note') ? { note: text('note') } : {}),
      });
      onLogged();
    } catch (caught) {
      setError(errorMessage(caught, 'Unable to log the session.'));
      setBusy(false);
    }
  }
  return (
    <Dialog title="Log study time" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <ErrorBanner message={error} />
        <Field label="Course (optional)">
          <select name="courseId" className={fieldClass} defaultValue="">
            <option value="">General study</option>
            {courses.filter((course) => course.status !== 'COMPLETED' && course.status !== 'DROPPED').map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Minutes"><input name="minutes" type="number" required min={1} max={1440} defaultValue={60} className={fieldClass} /></Field>
          <Field label="Date"><input name="studiedOn" type="date" max={today} defaultValue={today} className={fieldClass} /></Field>
        </div>
        <Field label="Note (optional)"><input name="note" maxLength={500} className={fieldClass} placeholder="What did you cover?" /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Log time'}</Button></div>
      </form>
    </Dialog>
  );
}

function AddGoalDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [type, setType] = useState<GoalType>('WEEKLY_STUDY_HOURS');
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const dueDate = String(form.get('dueDate') ?? '');
    try {
      await createGoal({ type, target: Number(form.get('target')), ...(type === 'COURSES_COMPLETED' && dueDate ? { dueDate } : {}) });
      onCreated();
    } catch (caught) {
      setError(errorMessage(caught, 'Unable to add the goal.'));
    }
  }
  return (
    <Dialog title="Add a learning goal" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <ErrorBanner message={error} />
        <Field label="Goal">
          <select value={type} onChange={(event) => setType(event.target.value as GoalType)} className={fieldClass}>
            <option value="WEEKLY_STUDY_HOURS">Study hours every week</option>
            <option value="COURSES_COMPLETED">Complete courses by a date</option>
          </select>
        </Field>
        <Field label={type === 'WEEKLY_STUDY_HOURS' ? 'Hours per week' : 'Courses to complete'}><input name="target" type="number" required min={1} max={168} defaultValue={type === 'WEEKLY_STUDY_HOURS' ? 5 : 2} className={fieldClass} /></Field>
        {type === 'COURSES_COMPLETED' ? <Field label="By"><input name="dueDate" type="date" className={fieldClass} /></Field> : null}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary">Add goal</Button></div>
      </form>
    </Dialog>
  );
}

export function LearningHub() {
  const [filter, setFilter] = useState<CourseStatus | undefined>(undefined);
  const [dialog, setDialog] = useState<'course' | 'study' | 'goal' | null>(null);
  const summary = useCachedResource('learning:summary', getLearningSummary);
  const courses = useCachedResource(`learning:courses:${filter ?? 'all'}`, () => listCourses(filter));
  const everyCourse = useCachedResource('learning:courses:all', () => listCourses());
  const sessions = useCachedResource('learning:sessions', () => listStudySessions(8));
  const [actionError, setActionError] = useState('');

  const refreshAll = useCallback(() => {
    void summary.refresh();
    void courses.refresh();
    void everyCourse.refresh();
    void sessions.refresh();
  }, [summary, courses, everyCourse, sessions]);

  async function removeSession(id: string) {
    setActionError('');
    try { await deleteStudySession(id); refreshAll(); } catch (caught) { setActionError(errorMessage(caught, 'Unable to delete the session.')); }
  }
  async function removeGoal(id: string) {
    setActionError('');
    try { await deleteGoal(id); refreshAll(); } catch (caught) { setActionError(errorMessage(caught, 'Unable to delete the goal.')); }
  }

  const data = summary.data;
  if (summary.isLoading && !data) return <div className="rounded-md border border-line bg-surface p-5 text-secondary">Loading your learning…</div>;
  if (summary.error && !data) return <ErrorBanner message={summary.error} />;
  if (!data) return null;

  const closeAndRefresh = () => { setDialog(null); refreshAll(); };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => setDialog('course')}><Plus className="h-4 w-4" aria-hidden="true" />Add course</Button>
        <Button onClick={() => setDialog('study')}><Clock className="h-4 w-4" aria-hidden="true" />Log study time</Button>
        <Button onClick={() => setDialog('goal')}><Target className="h-4 w-4" aria-hidden="true" />Add goal</Button>
      </div>
      <ErrorBanner message={actionError} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Flame} label="Study streak" value={`${data.streak.current} day${data.streak.current === 1 ? '' : 's'}`} hint={`Longest ${data.streak.longest}`} />
        <Stat icon={Clock} label="Last 7 days" value={formatMinutes(data.minutesLast7Days)} />
        <Stat icon={BookOpen} label="In progress" value={String(data.courseCounts.IN_PROGRESS ?? 0)} hint={`${data.courseCounts.COMPLETED ?? 0} completed`} />
        <Stat icon={Award} label="Certificates this year" value={String(data.certificates.issuedThisYear)} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Goals">
          {data.goals.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-secondary">No goals yet. Try “5 study hours every week”.</p>
          ) : (
            <ul className="space-y-4 p-4">
              {data.goals.map((goal) => (
                <li key={goal.id}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span>{goal.type === 'WEEKLY_STUDY_HOURS' ? `Study ${goal.target} h per week` : `Complete ${goal.target} course${goal.target === 1 ? '' : 's'}${goal.dueDate ? ` by ${formatDay(goal.dueDate)}` : ''}`}</span>
                    <span className="flex items-center gap-2 text-xs text-secondary">
                      <span className="tabular-nums">{goal.progress.current}/{goal.progress.target} {goal.progress.unit}</span>
                      <button type="button" onClick={() => void removeGoal(goal.id)} aria-label="Delete goal" className="rounded p-1 text-muted hover:bg-elevated hover:text-foreground"><Trash2 className="h-3.5 w-3.5" /></button>
                    </span>
                  </div>
                  <div className="mt-1.5"><ProgressBar percent={goal.progress.percent} label="Goal progress" /></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Study time"><StudyChart days={data.studyByDay} /></Card>
      </div>

      <Card
        title="Courses"
        action={
          <div className="flex gap-1" role="tablist" aria-label="Filter courses">
            {FILTERS.map((entry) => (
              <button key={entry.label} type="button" role="tab" aria-selected={filter === entry.value} onClick={() => setFilter(entry.value)} className={cn('rounded px-2 py-1 text-xs', filter === entry.value ? 'bg-elevated text-foreground' : 'text-secondary hover:text-foreground')}>{entry.label}</button>
            ))}
          </div>
        }
      >
        {courses.data?.courses.length ? (
          <ul className="divide-y divide-line">
            {courses.data.courses.map((course) => (
              <li key={course.id}>
                <Link href={`/learning/courses/${course.id}`} className="grid gap-2 px-4 py-3 hover:bg-elevated sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{course.title}</span>
                    <span className="text-xs text-muted">{PROVIDER_LABELS[course.provider]} · {STATUS_LABELS[course.status]}{course.nextModule && course.status === 'IN_PROGRESS' ? ` · Next: ${course.nextModule.title}` : ''}</span>
                  </span>
                  <span>
                    <span className="flex justify-between text-xs text-secondary"><span>{course.moduleCount ? `${course.modulesDone}/${course.moduleCount} modules` : 'Progress'}</span><span className="tabular-nums">{course.progressPercent}%</span></span>
                    <span className="mt-1 block"><ProgressBar percent={course.progressPercent} label={`${course.title} progress`} /></span>
                  </span>
                  <span className="text-xs text-secondary sm:text-right">{formatMinutes(course.loggedMinutes)} studied{course.targetDate ? ` · due ${formatDay(course.targetDate)}` : ''}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-secondary">{courses.isLoading ? 'Loading…' : 'No courses here yet. Add one to start tracking.'}</p>
        )}
      </Card>

      <Card title="Recent study sessions">
        {sessions.data?.sessions.length ? (
          <ul className="divide-y divide-line">
            {sessions.data.sessions.map((session) => (
              <li key={session.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 truncate"><span className="font-medium">{formatMinutes(session.minutes)}</span> <span className="text-secondary">{session.course ? session.course.title : 'General study'}{session.note ? ` — ${session.note}` : ''}</span></span>
                <span className="flex shrink-0 items-center gap-2 text-xs text-muted">{formatDay(session.studiedOn)}<button type="button" onClick={() => void removeSession(session.id)} aria-label="Delete session" className="rounded p-1 hover:bg-elevated hover:text-foreground"><Trash2 className="h-3.5 w-3.5" /></button></span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-center text-sm text-secondary">Nothing logged yet.</p>
        )}
      </Card>

      {dialog === 'course' ? <AddCourseDialog onClose={() => setDialog(null)} onCreated={closeAndRefresh} /> : null}
      {dialog === 'study' ? <LogStudyDialog courses={everyCourse.data?.courses ?? []} today={data.today} onClose={() => setDialog(null)} onLogged={closeAndRefresh} /> : null}
      {dialog === 'goal' ? <AddGoalDialog onClose={() => setDialog(null)} onCreated={closeAndRefresh} /> : null}
    </div>
  );
}
