# 0002. Cookie sessions with rotating refresh tokens

**Status:** accepted

## Context
The web app and API are separate origins during development, and tokens kept in `localStorage` can be stolen by any script injected into the page.

## Decision
Keep a short-lived access token and a rotating refresh session in HTTP-only cookies. Require an `X-CSRF-Token` header on every write. Store only hashes of refresh tokens, and revoke all other sessions when the password changes. Cache a verified session for 15 seconds to save a database query on each request.

## Consequences
- Scripts cannot read the tokens; CSRF is handled explicitly.
- The 15-second cache means a revoked session can work for a few seconds on other API instances. Logout and password change clear the local cache immediately.
- Cross-origin deployments need `CORS_ORIGIN` and, for production, a shared `COOKIE_DOMAIN`.
