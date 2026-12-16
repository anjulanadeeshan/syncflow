import 'server-only';
export type ProjectHealth = 'ON_TRACK' | 'AT_RISK' | 'BEHIND' | 'NOT_APPLICABLE';

export interface ProjectHealthInput {
  status: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
  startDate: Date | null;
  targetDate: Date | null;
  total: number;
  done: number;
  overdue: number;
  now: Date;
}

/**
 * Simple, explainable rule (not a prediction):
 * - Only active projects with a start and target date are rated.
 * - BEHIND: more than 2 overdue tasks, or the target date has passed with open tasks.
 * - AT_RISK: 1-2 overdue tasks, or progress is more than 10 points behind the
 *   share of the schedule that has elapsed.
 * - ON_TRACK: otherwise.
 */
export function computeProjectHealth(input: ProjectHealthInput): ProjectHealth {
  const { status, startDate, targetDate, total, done, overdue, now } = input;
  if (status !== 'ACTIVE' || !startDate || !targetDate) return 'NOT_APPLICABLE';

  const open = total - done;
  if (overdue > 2 || (targetDate.getTime() < now.getTime() && open > 0)) {
    return 'BEHIND';
  }
  if (overdue > 0) return 'AT_RISK';

  const span = targetDate.getTime() - startDate.getTime();
  if (span > 0 && total > 0) {
    const elapsed = Math.min(
      1,
      Math.max(0, (now.getTime() - startDate.getTime()) / span),
    );
    if (done / total < elapsed - 0.1) return 'AT_RISK';
  }
  return 'ON_TRACK';
}
