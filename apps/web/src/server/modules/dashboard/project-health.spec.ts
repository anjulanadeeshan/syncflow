import { describe, expect, it } from 'vitest';
import { computeProjectHealth } from './project-health';

const now = new Date('2026-06-15T00:00:00Z');
const base = {
  status: 'ACTIVE' as const,
  startDate: new Date('2026-06-01T00:00:00Z'),
  targetDate: new Date('2026-06-29T00:00:00Z'), // half way through at `now`
  total: 10,
  done: 5,
  overdue: 0,
  now,
};

describe('computeProjectHealth', () => {
  it('is on track when progress matches the schedule', () => {
    expect(computeProjectHealth(base)).toBe('ON_TRACK');
  });

  it('is at risk with one or two overdue tasks', () => {
    expect(computeProjectHealth({ ...base, overdue: 1 })).toBe('AT_RISK');
    expect(computeProjectHealth({ ...base, overdue: 2 })).toBe('AT_RISK');
  });

  it('is at risk when progress lags the elapsed time', () => {
    expect(computeProjectHealth({ ...base, done: 2 })).toBe('AT_RISK');
  });

  it('is behind with more than two overdue tasks', () => {
    expect(computeProjectHealth({ ...base, overdue: 3 })).toBe('BEHIND');
  });

  it('is behind when the target date passed with open tasks', () => {
    expect(
      computeProjectHealth({
        ...base,
        targetDate: new Date('2026-06-10T00:00:00Z'),
        done: 9,
      }),
    ).toBe('BEHIND');
  });

  it('is not rated without dates or when the project is not active', () => {
    expect(computeProjectHealth({ ...base, targetDate: null })).toBe(
      'NOT_APPLICABLE',
    );
    expect(computeProjectHealth({ ...base, startDate: null })).toBe(
      'NOT_APPLICABLE',
    );
    expect(computeProjectHealth({ ...base, status: 'ON_HOLD' })).toBe(
      'NOT_APPLICABLE',
    );
  });
});
