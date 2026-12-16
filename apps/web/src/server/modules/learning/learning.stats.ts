import 'server-only';
/**
 * Pure calendar maths for study streaks, weekly totals and goal progress.
 * Dates are plain `YYYY-MM-DD` strings in the user's local calendar, so none of
 * this depends on the server's time zone.
 */

const DAY_MS = 86_400_000;

export function addDays(date: string, days: number): string {
  const next = new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS);
  return next.toISOString().slice(0, 10);
}

export interface Streak {
  /** Consecutive days studied, ending today, or yesterday if today is still open. */
  current: number;
  longest: number;
}

export function computeStreak(studiedDates: Iterable<string>, today: string): Streak {
  const days = new Set(studiedDates);
  if (days.size === 0) return { current: 0, longest: 0 };

  // Current: walk back from today (or yesterday when nothing is logged yet today,
  // so the streak is not lost before the day is over).
  let cursor = days.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (days.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  const sorted = [...days].sort();
  let longest = 1;
  let run = 1;
  for (let index = 1; index < sorted.length; index += 1) {
    run = sorted[index] === addDays(sorted[index - 1]!, 1) ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  return { current, longest: Math.max(longest, current) };
}

export type GoalType = 'WEEKLY_STUDY_HOURS' | 'COURSES_COMPLETED';

export interface GoalProgress {
  current: number;
  target: number;
  percent: number;
  unit: 'hours' | 'courses';
}

export function computeGoalProgress(
  goal: { type: GoalType; target: number },
  measured: { minutesLast7Days: number; coursesCompleted: number },
): GoalProgress {
  const isHours = goal.type === 'WEEKLY_STUDY_HOURS';
  const current = isHours
    ? Math.round((measured.minutesLast7Days / 60) * 10) / 10
    : measured.coursesCompleted;
  const percent =
    goal.target <= 0 ? 0 : Math.min(100, Math.round((current / goal.target) * 100));
  return { current, target: goal.target, percent, unit: isHours ? 'hours' : 'courses' };
}

/** Progress for a course with modules: share of modules completed. */
export function moduleProgressPercent(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}
