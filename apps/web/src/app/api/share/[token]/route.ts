import { route } from "@/server/route";
import { shares } from "@/server/services";

/** The anonymous, read-only supervisor view. No session; the token is the credential. */
export const GET = route({
  auth: false,
  rateLimit: { name: "share-view", limit: 30, windowMs: 60_000 },
  headers: { "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" },
  // Tokens are 43 base64url characters; reject anything else before hashing.
  handler: ({ params }) => shares().view(/^[A-Za-z0-9_-]{43}$/.test(params.token) ? params.token : ""),
});
