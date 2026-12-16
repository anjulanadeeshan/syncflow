import 'server-only';
import { addDays } from '../learning/learning.stats';

/** The Monday on or before the given YYYY-MM-DD date. Weeks start on Monday. */
export function mondayOf(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(date, -((weekday + 6) % 7));
}

export function weekDays(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_unused, index) => addDays(weekStart, index));
}
