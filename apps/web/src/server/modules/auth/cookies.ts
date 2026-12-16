import "server-only";
import { randomBytes } from "node:crypto";
import type { NextResponse } from "next/server";
import { getEnv } from "@/server/env";
import { CSRF_COOKIE_NAME } from "@/server/http/csrf";
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from "./constants";

// The long-lived refresh token is only sent to the auth routes.
const REFRESH_PATH = "/api/auth";

function baseOptions() {
  const env = getEnv();
  return {
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export const createCsrfToken = (): string => randomBytes(32).toString("base64url");

export function setAuthCookies(response: NextResponse, accessToken: string, refreshToken: string): void {
  const env = getEnv();
  response.cookies.set(ACCESS_COOKIE_NAME, accessToken, {
    ...baseOptions(),
    httpOnly: true,
    path: "/",
    maxAge: env.ACCESS_TOKEN_TTL_MINUTES * 60,
  });
  response.cookies.set(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseOptions(),
    httpOnly: true,
    path: REFRESH_PATH,
    maxAge: env.SESSION_TTL_HOURS * 60 * 60,
  });
}

/** Readable by the page on purpose: it has to copy the value into a header. */
export function setCsrfCookie(response: NextResponse, token: string): void {
  response.cookies.set(CSRF_COOKIE_NAME, token, {
    ...baseOptions(),
    httpOnly: false,
    path: "/",
    maxAge: getEnv().SESSION_TTL_HOURS * 60 * 60,
  });
}

export function clearAllCookies(response: NextResponse): void {
  for (const [name, path] of [
    [ACCESS_COOKIE_NAME, "/"],
    [REFRESH_COOKIE_NAME, REFRESH_PATH],
    [CSRF_COOKIE_NAME, "/"],
  ]) {
    response.cookies.set(name, "", { ...baseOptions(), path, maxAge: 0 });
  }
}
