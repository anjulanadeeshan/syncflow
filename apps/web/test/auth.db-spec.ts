import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as getCsrf } from "@/app/api/auth/csrf/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { GET as meRoute, PATCH as updateMeRoute } from "@/app/api/auth/me/route";
import { POST as changeRoute } from "@/app/api/auth/password/change/route";
import { POST as refreshRoute } from "@/app/api/auth/refresh/route";
import { POST as registerRoute } from "@/app/api/auth/register/route";
import { getDb } from "@/server/db";

type Handler = (request: NextRequest) => Promise<Response>;

/** A stand-in browser: keeps cookies between calls and copies the CSRF cookie into the header. */
function browser() {
  const cookies = new Map<string, string>();
  async function call(handler: Handler, method: string, path: string, body?: unknown, csrf = true) {
    const headers = new Headers();
    if (cookies.size) headers.set("cookie", [...cookies].map(([name, value]) => `${name}=${value}`).join("; "));
    const token = cookies.get("syncflow_csrf");
    if (csrf && token) headers.set("x-csrf-token", token);
    const response = await handler(
      new NextRequest(`http://localhost${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
    for (const header of response.headers.getSetCookie()) {
      const [name, value] = header.split(";")[0].split("=");
      if (value) cookies.set(name, value);
      else cookies.delete(name);
    }
    const json = response.status === 204 ? undefined : await response.json();
    return { status: response.status, body: json, setCookies: response.headers.getSetCookie().join("\n") };
  }
  const client = {
    cookies,
    csrf: () => call(getCsrf, "GET", "/api/auth/csrf"),
    register: (email: string, password = PASSWORD) =>
      call(registerRoute, "POST", "/api/auth/register", { email, name: "Test Person", password }),
    login: (email: string, password = PASSWORD) => call(loginRoute, "POST", "/api/auth/login", { email, password }),
    refresh: () => call(refreshRoute, "POST", "/api/auth/refresh"),
    logout: () => call(logoutRoute, "POST", "/api/auth/logout"),
    me: () => call(meRoute, "GET", "/api/auth/me"),
    updateMe: (body: unknown) => call(updateMeRoute, "PATCH", "/api/auth/me", body),
    changePassword: (currentPassword: string, newPassword: string) =>
      call(changeRoute, "POST", "/api/auth/password/change", { currentPassword, newPassword }),
    call,
  };
  return client;
}

async function signedUp(email: string) {
  const client = browser();
  await client.csrf();
  expect((await client.register(email)).status).toBe(201);
  return client;
}

const PASSWORD = "SecurePassword123";
const NEW_PASSWORD = "BrandNewPassword456";

describe("auth routes", () => {
  beforeEach(async () => {
    const db = getDb();
    await db.rateLimitHit.deleteMany();
    await db.invitation.deleteMany();
    await db.organizationMember.deleteMany();
    await db.organization.deleteMany();
    await db.session.deleteMany();
    await db.user.deleteMany();
  });
  afterAll(async () => {
    await getDb().$disconnect();
  });

  it("rejects state changes without a matching CSRF token", async () => {
    const response = await browser().register("person@example.com");
    expect(response.status).toBe(403);
    expect(response.body.code).toBe("CSRF_TOKEN_INVALID");
  });

  it("registers, authenticates, rotates the session, and logs out", async () => {
    const client = browser();
    await client.csrf();
    const registration = await client.register("Person@Example.com");
    expect(registration.status).toBe(201);
    expect(registration.body.user).toMatchObject({ email: "person@example.com", name: "Test Person" });
    expect(registration.body.user).not.toHaveProperty("passwordHash");
    expect(registration.setCookies).toMatch(/syncflow_access=.*HttpOnly/i);
    expect(registration.setCookies).toMatch(/syncflow_refresh=.*Path=\/api\/auth/i);

    const stored = await getDb().user.findUniqueOrThrow({ where: { email: "person@example.com" } });
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    const workspaces = await getDb().organizationMember.findMany({
      where: { userId: stored.id },
      include: { organization: true },
    });
    expect(workspaces).toHaveLength(1);
    expect(workspaces[0]).toMatchObject({ role: "OWNER", organization: { name: "Personal" } });

    expect((await client.me()).body.user.email).toBe("person@example.com");
    expect((await client.refresh()).status).toBe(200);
    expect((await client.logout()).status).toBe(204);
    expect((await client.me()).status).toBe(401);
    expect(await getDb().session.count({ where: { revokedAt: { not: null } } })).toBe(1);

    await client.csrf();
    expect((await client.login("person@example.com")).status).toBe(200);
    expect((await client.me()).status).toBe(200);
  });

  it("rejects a repeated email", async () => {
    await signedUp("twice@example.com");
    const second = browser();
    await second.csrf();
    const response = await second.register("twice@example.com");
    expect(response.status).toBe(409);
    expect(response.body.code).toBe("EMAIL_ALREADY_REGISTERED");
  });

  it("ends the session when an old refresh token is replayed", async () => {
    const client = await signedUp("replay@example.com");
    const stolen = client.cookies.get("syncflow_refresh") as string;
    expect((await client.refresh()).status).toBe(200);
    client.cookies.set("syncflow_refresh", stolen);
    expect((await client.refresh()).body.code).toBe("AUTH_SESSION_INVALID");
    expect((await client.me()).status).toBe(401);
  });

  it("validates input and returns generic login failures", async () => {
    const client = browser();
    await client.csrf();
    const invalid = await client.call(registerRoute, "POST", "/api/auth/register", {
      email: "invalid",
      name: "",
      password: "weak",
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe("VALIDATION_FAILED");
    expect(invalid.body.details.length).toBeGreaterThan(0);

    const login = await client.login("missing@example.com");
    expect(login.status).toBe(401);
    expect(login.body).toMatchObject({ code: "AUTH_INVALID_CREDENTIALS", message: "Invalid email or password." });
  });

  it("rate limits repeated login attempts", async () => {
    const client = browser();
    await client.csrf();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 6; attempt += 1) statuses.push((await client.login("rate@example.com")).status);
    // The sixth is refused unless the six attempts straddled two one-minute windows.
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    const rows = await getDb().rateLimitHit.findMany();
    if (rows.length === 1) expect(statuses[5]).toBe(429);
  });

  it("changes the password and signs out other devices only", async () => {
    const first = await signedUp("change@example.com");
    const second = browser();
    await second.csrf();
    expect((await second.login("change@example.com")).status).toBe(200);
    // Cache the other device's session, so the revocation has to beat the cache.
    expect((await second.me()).status).toBe(200);

    const wrong = await first.changePassword("WrongPassword123", NEW_PASSWORD);
    expect(wrong.body.code).toBe("CURRENT_PASSWORD_INCORRECT");
    expect((await first.changePassword(PASSWORD, PASSWORD)).body.code).toBe("PASSWORD_UNCHANGED");
    expect((await first.changePassword(PASSWORD, NEW_PASSWORD)).status).toBe(204);

    expect((await first.me()).status).toBe(200);
    expect((await second.me()).status).toBe(401);
    expect((await second.login("change@example.com", NEW_PASSWORD)).status).toBe(200);
  });

  it("rejects a logged-out session even though it was just cached", async () => {
    const client = await signedUp("cache@example.com");
    const access = client.cookies.get("syncflow_access") as string;
    expect((await client.me()).status).toBe(200);
    expect((await client.logout()).status).toBe(204);
    client.cookies.set("syncflow_access", access);
    expect((await client.me()).status).toBe(401);
  });

  it("requires sign-in to change a password or update a profile", async () => {
    const client = browser();
    await client.csrf();
    expect((await client.changePassword(PASSWORD, NEW_PASSWORD)).status).toBe(401);
    expect((await client.updateMe({ name: "Nobody" })).status).toBe(401);
  });

  it("updates only the caller's profile and validates the time zone", async () => {
    const mine = await signedUp("profile@example.com");
    const other = await signedUp("other@example.com");

    const updated = await mine.updateMe({ name: "  New Name  ", timezone: "Asia/Colombo" });
    expect(updated.body.user).toMatchObject({ name: "New Name", timezone: "Asia/Colombo" });
    expect(updated.body.user).not.toHaveProperty("passwordHash");
    expect((await mine.me()).body.user).toMatchObject({ name: "New Name", timezone: "Asia/Colombo" });
    expect((await other.me()).body.user).toMatchObject({ name: "Test Person", timezone: "UTC" });

    expect((await mine.updateMe({ timezone: "Mars/Olympus" })).body.code).toBe("VALIDATION_FAILED");
    expect((await mine.updateMe({ email: "hijack@example.com" })).status).toBe(400);
  });
});
