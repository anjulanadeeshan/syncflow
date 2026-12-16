import "server-only";
import type { PublicUser } from "./types";

interface CachedSession {
  user: PublicUser;
  sessionExpiresAt: Date;
  cachedUntil: number;
}

/**
 * Short-lived in-memory cache of authenticated sessions.
 *
 * Every API request used to cost one or two database round trips just to
 * prove who the caller is. A few seconds of caching removes that from nearly
 * every request while keeping revocation prompt:
 *
 * - Revoking paths in service.ts (logout, password change, refresh
 *   token reuse) and profile updates call `invalidateSession` or
 *   `invalidateUser`, so on a single server instance they take effect at once.
 * - With several server instances, another instance may keep honouring a revoked
 *   session for at most `ttlMs`. That window is the price of the cache, so keep
 *   the TTL small.
 */
export class SessionCache {
  private readonly entries = new Map<string, CachedSession>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries = 1_000,
  ) {}

  get(sessionId: string, userId: string, now = Date.now()): PublicUser | null {
    const entry = this.entries.get(sessionId);
    if (!entry) return null;
    if (
      entry.cachedUntil <= now ||
      entry.sessionExpiresAt.getTime() <= now ||
      entry.user.id !== userId
    ) {
      this.entries.delete(sessionId);
      return null;
    }
    return entry.user;
  }

  set(
    sessionId: string,
    user: PublicUser,
    sessionExpiresAt: Date,
    now = Date.now(),
  ): void {
    if (this.ttlMs <= 0) return;
    this.entries.delete(sessionId);
    this.entries.set(sessionId, {
      user,
      sessionExpiresAt,
      cachedUntil: now + this.ttlMs,
    });
    // Maps iterate in insertion order, so the first key is the oldest entry.
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }

  invalidateSession(sessionId: string): void {
    this.entries.delete(sessionId);
  }

  invalidateUser(userId: string): void {
    for (const [sessionId, entry] of this.entries) {
      if (entry.user.id === userId) this.entries.delete(sessionId);
    }
  }
}
