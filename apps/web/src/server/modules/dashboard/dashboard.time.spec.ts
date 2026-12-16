import { describe, expect, it } from 'vitest';
import { localDayBounds } from './dashboard.time';

describe('localDayBounds', () => {
  it('returns the UTC day for UTC', () => {
    const { start, end } = localDayBounds(
      new Date('2026-12-12T15:30:00Z'),
      'UTC',
    );
    expect(start.toISOString()).toBe('2026-12-12T00:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-13T00:00:00.000Z');
  });

  it('uses the local calendar day for a zone ahead of UTC', () => {
    // 23:00 UTC on the 12th is already the 13th in Colombo (UTC+5:30).
    const { start, end } = localDayBounds(
      new Date('2026-12-12T23:00:00Z'),
      'Asia/Colombo',
    );
    expect(start.toISOString()).toBe('2026-12-12T18:30:00.000Z');
    expect(end.toISOString()).toBe('2026-12-13T18:30:00.000Z');
  });

  it('uses the local calendar day for a zone behind UTC', () => {
    const { start, end } = localDayBounds(
      new Date('2026-12-12T03:00:00Z'),
      'America/New_York',
    );
    expect(start.toISOString()).toBe('2026-12-11T05:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-12T05:00:00.000Z');
  });

  it('handles a 23-hour daylight-saving day', () => {
    const { start, end } = localDayBounds(
      new Date('2026-03-08T12:00:00Z'),
      'America/New_York',
    );
    expect(end.getTime() - start.getTime()).toBe(23 * 3_600_000);
  });

  it('falls back to UTC for an unknown zone', () => {
    const { start } = localDayBounds(new Date('2026-12-12T15:30:00Z'), 'Nope/Zone');
    expect(start.toISOString()).toBe('2026-12-12T00:00:00.000Z');
  });
});
