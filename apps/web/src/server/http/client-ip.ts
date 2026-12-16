import "server-only";

/**
 * The visitor's address, for rate limiting. Vercel overwrites `x-forwarded-for`, so clients
 * cannot forge it there. On a host that passes the header through, this would not be safe.
 * Requests without it share one bucket, which limits more rather than less.
 */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 64) || "unknown";
}
