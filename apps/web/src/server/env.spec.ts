import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const production = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://user:password@database.example/syncflow",
  WEB_URL: "https://app.syncflow.example/",
  AUTH_ACCESS_SECRET: "access-secret-with-at-least-32-characters",
  AUTH_REFRESH_SECRET: "refresh-secret-with-at-least-32-characters",
  INVITATION_TOKEN_SECRET: "invitation-secret-with-at-least-32-chars",
};

describe("parseEnv", () => {
  it("has working defaults for development", () => {
    const env = parseEnv({ COOKIE_DOMAIN: "" });
    expect(env).toMatchObject({ NODE_ENV: "development", SESSION_TTL_HOURS: 168, WEB_URL: "http://localhost:3000" });
    expect(env.COOKIE_DOMAIN).toBeUndefined();
  });

  it("accepts a complete production environment and trims the web address", () => {
    expect(parseEnv(production).WEB_URL).toBe("https://app.syncflow.example");
  });

  it("requires the database, web address and secrets in production", () => {
    expect(() => parseEnv({ NODE_ENV: "production" })).toThrow(/DATABASE_URL, WEB_URL, AUTH_ACCESS_SECRET/);
  });

  it("rejects a misspelled environment, which would turn off secure cookies", () => {
    expect(() => parseEnv({ ...production, NODE_ENV: "prodution" })).toThrow(/NODE_ENV/);
  });

  it("rejects short, repeated and placeholder secrets without printing them", () => {
    expect(() => parseEnv({ ...production, AUTH_ACCESS_SECRET: "tooshort-value" })).toThrow(
      "Invalid environment variables: AUTH_ACCESS_SECRET.",
    );
    expect(() => parseEnv({ ...production, AUTH_ACCESS_SECRET: production.AUTH_REFRESH_SECRET })).toThrow(/different/);
    expect(() =>
      parseEnv({ ...production, AUTH_ACCESS_SECRET: "replace-with-at-least-32-random-characters" }),
    ).toThrow(/placeholder/);
  });
});
