import { describe, expect, it } from "vitest";
import type { PublicUser } from "./types";
import { SessionCache } from "./session-cache";

const user = (id: string): PublicUser => ({
  id,
  email: `${id}@example.test`,
  name: id,
  timezone: "UTC",
  createdAt: new Date(0),
  updatedAt: new Date(0),
});
const later = new Date(Date.now() + 3_600_000);

describe("SessionCache", () => {
  it("returns a cached user until the TTL passes", () => {
    const cache = new SessionCache(10_000);
    cache.set("s1", user("u1"), later, 1_000);
    expect(cache.get("s1", "u1", 5_000)?.id).toBe("u1");
    expect(cache.get("s1", "u1", 11_001)).toBeNull();
  });

  it("never serves an entry past the session expiry", () => {
    const cache = new SessionCache(10_000);
    const expiresAt = new Date(2_000);
    cache.set("s1", user("u1"), expiresAt, 1_000);
    expect(cache.get("s1", "u1", 2_500)).toBeNull();
  });

  it("rejects a session id presented with a different user", () => {
    const cache = new SessionCache(10_000);
    cache.set("s1", user("u1"), later, 1_000);
    expect(cache.get("s1", "someone-else", 1_500)).toBeNull();
  });

  it("invalidates one session or every session of a user", () => {
    const cache = new SessionCache(10_000);
    cache.set("s1", user("u1"), later, 1_000);
    cache.set("s2", user("u1"), later, 1_000);
    cache.set("s3", user("u2"), later, 1_000);

    cache.invalidateSession("s1");
    expect(cache.get("s1", "u1", 1_500)).toBeNull();
    expect(cache.get("s2", "u1", 1_500)).not.toBeNull();

    cache.invalidateUser("u1");
    expect(cache.get("s2", "u1", 1_500)).toBeNull();
    expect(cache.get("s3", "u2", 1_500)).not.toBeNull();
  });

  it("evicts the oldest entries beyond its size limit", () => {
    const cache = new SessionCache(10_000, 2);
    cache.set("s1", user("u1"), later, 1_000);
    cache.set("s2", user("u2"), later, 1_000);
    cache.set("s3", user("u3"), later, 1_000);
    expect(cache.get("s1", "u1", 1_500)).toBeNull();
    expect(cache.get("s3", "u3", 1_500)).not.toBeNull();
  });

  it("caches nothing when the TTL is zero", () => {
    const cache = new SessionCache(0);
    cache.set("s1", user("u1"), later, 1_000);
    expect(cache.get("s1", "u1", 1_001)).toBeNull();
  });
});
