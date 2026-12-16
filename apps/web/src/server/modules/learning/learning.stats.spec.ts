import { describe, expect, it } from 'vitest';
import { addDays, computeGoalProgress, computeStreak, moduleProgressPercent } from './learning.stats';

describe('computeStreak', () => {
  it('is zero without sessions', () => {
    expect(computeStreak([], '2026-12-12')).toEqual({ current: 0, longest: 0 });
  });

  it('counts consecutive days ending today', () => {
    expect(computeStreak(['2026-12-10', '2026-12-11', '2026-12-12'], '2026-12-12').current).toBe(3);
  });

  it('keeps the streak alive when only yesterday is logged', () => {
    expect(computeStreak(['2026-12-10', '2026-12-11'], '2026-12-12').current).toBe(2);
  });

  it('resets once a full day is missed', () => {
    expect(computeStreak(['2026-12-09', '2026-12-10'], '2026-12-12').current).toBe(0);
  });

  it('tracks the longest run separately', () => {
    const result = computeStreak(
      ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-12-12'],
      '2026-12-12',
    );
    expect(result).toEqual({ current: 1, longest: 4 });
  });

  it('ignores duplicate days and crosses month and year ends', () => {
    expect(
      computeStreak(['2026-12-31', '2026-12-31', '2027-01-01'], '2027-01-01').current,
    ).toBe(2);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });
});

describe('computeGoalProgress', () => {
  it('measures weekly study hours against the target', () => {
    expect(
      computeGoalProgress({ type: 'WEEKLY_STUDY_HOURS', target: 5 }, { minutesLast7Days: 150, coursesCompleted: 0 }),
    ).toEqual({ current: 2.5, target: 5, percent: 50, unit: 'hours' });
  });

  it('caps progress at 100 percent', () => {
    expect(
      computeGoalProgress({ type: 'COURSES_COMPLETED', target: 2 }, { minutesLast7Days: 0, coursesCompleted: 3 }).percent,
    ).toBe(100);
  });
});

describe('moduleProgressPercent', () => {
  it('rounds the share of completed modules', () => {
    expect(moduleProgressPercent(1, 3)).toBe(33);
    expect(moduleProgressPercent(0, 0)).toBe(0);
  });
});
