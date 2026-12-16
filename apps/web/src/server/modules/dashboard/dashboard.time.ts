import 'server-only';
/**
 * Time-zone helpers for "today" boundaries. Dashboards must treat a day as the
 * user's local day, not the server's UTC day.
 */

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function localParts(date: Date, timeZone: string): LocalParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  const values: Record<string, number> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  return {
    year: values.year!,
    month: values.month!,
    day: values.day!,
    hour: values.hour!,
    minute: values.minute!,
    second: values.second!,
  };
}

/** Milliseconds to add to a UTC instant to get the wall-clock time in the zone. */
function zoneOffsetMs(date: Date, timeZone: string): number {
  const p = localParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** The UTC instant at which the given local calendar day starts in the zone. */
function startOfLocalDay(
  year: number,
  month: number,
  day: number,
  timeZone: string,
): Date {
  const guess = Date.UTC(year, month - 1, day);
  // Two passes settle the offset across daylight-saving transitions.
  let result = guess - zoneOffsetMs(new Date(guess), timeZone);
  result = guess - zoneOffsetMs(new Date(result), timeZone);
  return new Date(result);
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** Start (inclusive) and end (exclusive) of the user's local day containing `now`. */
export function localDayBounds(
  now: Date,
  timeZone: string,
): { start: Date; end: Date } {
  const zone = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const p = localParts(now, zone);
  const start = startOfLocalDay(p.year, p.month, p.day, zone);
  // Day 'p.day + 1' normalises month/year overflow through Date.UTC.
  const next = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
  const end = startOfLocalDay(
    next.getUTCFullYear(),
    next.getUTCMonth() + 1,
    next.getUTCDate(),
    zone,
  );
  return { start, end };
}

/** The user's local calendar date as YYYY-MM-DD. */
export function localDateString(now: Date, timeZone: string): string {
  const zone = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const p = localParts(now, zone);
  return `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** The UTC instant at which the given YYYY-MM-DD local calendar day starts in the zone. */
export function startOfLocalDate(date: string, timeZone: string): Date {
  const zone = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return startOfLocalDay(year, month, day, zone);
}
