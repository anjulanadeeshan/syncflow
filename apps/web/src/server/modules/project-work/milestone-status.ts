import 'server-only';
import { addDays } from '../learning/learning.stats';

export type MilestoneState = 'COMPLETED' | 'OVERDUE' | 'DUE_SOON' | 'UPCOMING';

export const DUE_SOON_DAYS = 7;

/** Whole days from `today` to `dueDate` (negative once it has passed). Both are YYYY-MM-DD. */
export function daysUntil(dueDate: string, today: string): number {
  return Math.round(
    (Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
  );
}

export function milestoneState(
  dueDate: string,
  completed: boolean,
  today: string,
): MilestoneState {
  if (completed) return 'COMPLETED';
  const days = daysUntil(dueDate, today);
  if (days < 0) return 'OVERDUE';
  return days <= DUE_SOON_DAYS ? 'DUE_SOON' : 'UPCOMING';
}

export { addDays };
