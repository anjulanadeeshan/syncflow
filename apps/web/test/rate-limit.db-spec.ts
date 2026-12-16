import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { createRateLimiter } from "@/server/http/rate-limit";

const rule = { name: "login", limit: 5, windowMs: 60_000 };
const limiter = createRateLimiter(getDb);
const now = Date.UTC(2026, 0, 1, 12, 0, 30);

describe("Postgres rate limiter", () => {
  beforeEach(async () => {
    await getDb().rateLimitHit.deleteMany();
  });
  afterAll(async () => {
    await getDb().$disconnect();
  });

  it("allows exactly the limit, even when requests arrive together", async () => {
    const results = await Promise.all(Array.from({ length: 12 }, () => limiter("login:a", rule, now)));
    expect(results.filter((result) => result.allowed)).toHaveLength(5);
    expect(results[0].retryAfterSeconds).toBe(30);
  });

  it("counts each caller and each window separately", async () => {
    for (let i = 0; i < 6; i++) await limiter("login:a", rule, now);
    expect((await limiter("login:b", rule, now)).allowed).toBe(true);
    expect((await limiter("login:a", rule, now + 60_000)).allowed).toBe(true);
  });

  it("removes rows that are more than a day old", async () => {
    await limiter("login:old", rule, now);
    await limiter("login:new", rule, now + 2 * 24 * 60 * 60 * 1000);
    const rows = await getDb().rateLimitHit.findMany();
    expect(rows.map((row) => row.key)).toEqual(["login:new"]);
  });
});
