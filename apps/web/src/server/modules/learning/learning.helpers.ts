import 'server-only';
import { BadRequestException, NotFoundException } from "@/server/nest-compat";

/** Parses a YYYY-MM-DD string into the UTC-midnight Date Prisma uses for DATE columns. */
export function toDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function fromDateOnly(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

export function notFound(code: string, message: string): never {
  throw new NotFoundException({ code, message });
}

export function badRequest(code: string, message: string): never {
  throw new BadRequestException({ code, message });
}

/**
 * Every id in `ids` must be owned by the caller. The count is taken with a
 * `userId` filter, so another user's id is indistinguishable from a missing one.
 */
export function assertAllOwned(
  ownedCount: number,
  ids: readonly string[],
  code: string,
  message: string,
): void {
  if (ownedCount !== new Set(ids).size) notFound(code, message);
}

export function assertDateOrder(
  start: string | null | undefined,
  end: string | null | undefined,
  code: string,
  message: string,
): void {
  if (start && end && end < start) badRequest(code, message);
}
