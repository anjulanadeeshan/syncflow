import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ApiError } from "./errors";
import { createRoute } from "./route";

const rateLimiter = vi.fn(async () => ({ allowed: true, retryAfterSeconds: 42 }));
const authenticate = vi.fn(async (request: NextRequest) =>
  request.headers.get("x-test-user") ? { userId: request.headers.get("x-test-user") as string } : null,
);
const route = createRoute({ authenticate, rateLimiter });

const CSRF = { cookie: "syncflow_csrf=abc123", "x-csrf-token": "abc123" };
const USER = { "x-test-user": "u1" };

function post(body: string, headers: Record<string, string> = { ...CSRF, ...USER }) {
  return new NextRequest("http://localhost/api/things?page=2", { method: "POST", body, headers });
}

const create = route({
  body: z.strictObject({ title: z.string().min(1) }),
  handler: ({ body, session }) => ({ title: body.title, owner: session.userId }),
});

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("route()", () => {
  it("passes validated input and the session to the handler", async () => {
    const response = await create(post('{"title":"Hello"}'));
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ title: "Hello", owner: "u1" });
  });

  it("lists each invalid or unknown field", async () => {
    const response = await create(post('{"title":"","admin":true}'));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body).toMatchObject({ statusCode: 400, code: "VALIDATION_FAILED", path: "/api/things?page=2" });
    expect(body.details.map((detail: { field: string }) => detail.field).sort()).toEqual(["admin", "title"]);
  });

  it("rejects malformed and oversized bodies", async () => {
    expect((await create(post("{nope"))).status).toBe(400);
    expect((await create(post(JSON.stringify({ title: "x".repeat(101 * 1024) })))).status).toBe(413);
  });

  it("requires a matching CSRF token on writes, before looking at the session", async () => {
    for (const headers of [USER, { ...USER, ...CSRF, "x-csrf-token": "zzz999" }]) {
      const response = await create(post('{"title":"x"}', headers));
      expect(response.status).toBe(403);
      expect((await response.json()).code).toBe("CSRF_TOKEN_INVALID");
    }
    expect(authenticate).not.toHaveBeenCalled();
  });

  it("requires sign-in unless the route opts out", async () => {
    const response = await create(post('{"title":"x"}', CSRF));
    expect(response.status).toBe(401);
    expect((await response.json()).code).toBe("AUTH_REQUIRED");

    const open = route({ auth: false, handler: () => ({ ok: true }) });
    const anonymous = await open(new NextRequest("http://localhost/api/open"));
    expect(anonymous.status).toBe(200);
    expect(authenticate).toHaveBeenCalledTimes(1);
  });

  it("answers 429 with Retry-After once the limit is reached", async () => {
    rateLimiter.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 42 });
    const handler = vi.fn();
    const limited = route({ auth: false, rateLimit: { name: "login", limit: 5, windowMs: 60_000 }, handler });
    const response = await limited(post("", { ...CSRF, "x-forwarded-for": "203.0.113.7, 10.0.0.1" }));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    expect(rateLimiter).toHaveBeenCalledWith("login:203.0.113.7", expect.anything());
    expect(handler).not.toHaveBeenCalled();
  });

  it("validates path parameters before checking permission", async () => {
    const authorize = vi.fn(async () => {
      throw new ApiError(404, "PROJECT_NOT_FOUND", "Project not found.");
    });
    const handler = vi.fn();
    const get = route({ params: z.object({ projectId: z.uuid() }), authorize, handler });
    const request = () => new NextRequest("http://localhost/api/p", { headers: USER });

    expect((await get(request(), { params: Promise.resolve({ projectId: "1" }) })).status).toBe(400);
    expect(authorize).not.toHaveBeenCalled();

    const projectId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
    expect((await get(request(), { params: Promise.resolve({ projectId }) })).status).toBe(404);
    expect(handler).not.toHaveBeenCalled();
  });

  it("supports empty responses and cookies", async () => {
    const logout = route({
      handler: ({ onResponse }) => onResponse((response) => response.cookies.set("syncflow_access", "")),
    });
    const response = await logout(post(""));
    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toContain("syncflow_access=");
  });

  it("hides internal errors and reports an unreachable database", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = (error: unknown) =>
      route({
        auth: false,
        handler: () => {
          throw error;
        },
      })(new NextRequest("http://localhost/api/x"));

    const crash = await failing(new Error("password=hunter2"));
    expect(crash.status).toBe(500);
    expect(JSON.stringify(await crash.json())).not.toContain("hunter2");

    const offline = await failing({ code: "P1001" });
    expect(offline.status).toBe(503);
    expect((await offline.json()).code).toBe("DATABASE_UNAVAILABLE");
  });
});
