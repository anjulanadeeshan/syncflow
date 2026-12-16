import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";

export type RateLimit = { name: string; limit: number; windowMs: number };
export type RateLimitResult = { allowed: boolean; retryAfterSeconds: number };
export type RateLimiter = (key: string, rule: RateLimit, now?: number) => Promise<RateLimitResult>;

const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

/** Fixed-window counter in Postgres, shared by every server instance. */
export function createRateLimiter(getDb: () => PrismaClient): RateLimiter {
  return async (key, { limit, windowMs }, now = Date.now()) => {
    const db = getDb();
    const windowStart = new Date(now - (now % windowMs));
    // One statement, so simultaneous requests cannot both read the old count.
    const [row] = await db.$queryRaw<{ count: number }[]>`
      INSERT INTO "rate_limit_hits" ("key", "window_start", "count")
      VALUES (${key}, ${windowStart}, 1)
      ON CONFLICT ("key", "window_start") DO UPDATE SET "count" = "rate_limit_hits"."count" + 1
      RETURNING "count"`;

    // The first request of a window also clears out old rows.
    if (row.count === 1) {
      await db.rateLimitHit.deleteMany({ where: { windowStart: { lt: new Date(now - STALE_AFTER_MS) } } });
    }
    return {
      allowed: row.count <= limit,
      retryAfterSeconds: Math.ceil((windowStart.getTime() + windowMs - now) / 1000),
    };
  };
}
