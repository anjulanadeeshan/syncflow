import { describe, expect, it } from 'vitest';
import { daysUntil, milestoneState } from './milestone-status';
import { milestoneDates, PROJECT_TEMPLATES } from './project-templates';
import { elapsedMinutes, MAX_TIMER_MINUTES } from './time.service';
import { mondayOf, weekDays } from './week';

describe('weeks', () => {
  it('moves any day back to its Monday', () => {
    expect(mondayOf('2026-12-14')).toBe('2026-12-14'); // Monday
    expect(mondayOf('2026-12-16')).toBe('2026-12-14'); // Wednesday
    expect(mondayOf('2026-12-20')).toBe('2026-12-14'); // Sunday belongs to the week before
    expect(mondayOf('2027-01-01')).toBe('2026-12-28'); // across a year boundary
  });

  it('lists seven consecutive days', () => {
    const days = weekDays('2026-12-28');
    expect(days).toHaveLength(7);
    expect(days[0]).toBe('2026-12-28');
    expect(days[6]).toBe('2027-01-03');
  });
});

describe('milestone state', () => {
  const today = '2026-12-12';

  it('counts whole days, negative once passed', () => {
    expect(daysUntil('2026-12-12', today)).toBe(0);
    expect(daysUntil('2026-12-19', today)).toBe(7);
    expect(daysUntil('2026-12-10', today)).toBe(-2);
  });

  it('classifies open milestones by how close they are', () => {
    expect(milestoneState('2026-12-11', false, today)).toBe('OVERDUE');
    expect(milestoneState('2026-12-12', false, today)).toBe('DUE_SOON');
    expect(milestoneState('2026-12-19', false, today)).toBe('DUE_SOON');
    expect(milestoneState('2026-12-20', false, today)).toBe('UPCOMING');
  });

  it('never calls a completed milestone overdue', () => {
    expect(milestoneState('2026-01-01', true, today)).toBe('COMPLETED');
  });
});

describe('timer minutes', () => {
  const start = new Date('2026-12-12T09:00:00Z');

  it('rounds to the nearest minute and never logs zero', () => {
    expect(elapsedMinutes(start, new Date('2026-12-12T09:00:10Z'))).toBe(1);
    expect(elapsedMinutes(start, new Date('2026-12-12T09:45:00Z'))).toBe(45);
  });

  it('caps a forgotten timer', () => {
    expect(elapsedMinutes(start, new Date('2026-12-15T09:00:00Z'))).toBe(MAX_TIMER_MINUTES);
  });
});

describe('project templates', () => {
  it('has unique ids and only references labels it defines', () => {
    expect(new Set(PROJECT_TEMPLATES.map((template) => template.id)).size).toBe(PROJECT_TEMPLATES.length);
    for (const template of PROJECT_TEMPLATES) {
      const labels = new Set(template.labels.map((label) => label.name));
      for (const task of template.tasks) {
        if (task.label) expect(labels.has(task.label)).toBe(true);
      }
    }
  });

  it('places milestones by week from the start', () => {
    const template = PROJECT_TEMPLATES.find((entry) => entry.id === 'coursework')!;
    expect(milestoneDates(template, '2026-12-01', null)).toEqual(['2026-12-15', '2026-12-29']);
  });

  it('scales milestones into a target date and keeps the last one on it', () => {
    const template = PROJECT_TEMPLATES.find((entry) => entry.id === 'coursework')!;
    const dates = milestoneDates(template, '2026-12-01', '2026-12-11');
    expect(dates[0]).toBe('2026-12-06');
    expect(dates[1]).toBe('2026-12-11');
  });
});
