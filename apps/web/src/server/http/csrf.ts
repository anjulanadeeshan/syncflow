import "server-only";
import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { ApiError } from "./errors";

export const CSRF_COOKIE_NAME = "syncflow_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

/** Double-submit check: the header must repeat the cookie, which other sites cannot read. */
export function assertCsrf(request: NextRequest): void {
  const cookie = Buffer.from(request.cookies.get(CSRF_COOKIE_NAME)?.value ?? "");
  const header = Buffer.from(request.headers.get(CSRF_HEADER_NAME) ?? "");
  if (cookie.length === 0 || cookie.length !== header.length || !timingSafeEqual(cookie, header)) {
    throw new ApiError(403, "CSRF_TOKEN_INVALID", "A valid CSRF token is required.");
  }
}
