# Authentication and session strategy

SyncFlow uses a short-lived access token plus a rotating, database-backed refresh session. This implements the architecture decision in `architecture.md` while allowing immediate logout and server-side session revocation.

## Credential and session lifecycle

1. Registration validates the request, normalizes the email, and hashes the password with Argon2id (`64 MiB` memory, `3` iterations, parallelism `1`).
2. Login performs a constant-work password check and returns the same error whether the email or password is wrong.
3. A successful registration or login creates a `Session` row and returns two HTTP-only cookies:
   - `syncflow_access`: a signed HS256 JWT with user ID, session ID, issuer, audience, and a 15-minute lifetime.
   - `syncflow_refresh`: an opaque 256-bit secret prefixed by its session UUID. Only an HMAC-SHA256 digest is stored in PostgreSQL. It expires after 7 days by default.
4. `POST /api/auth/refresh` verifies the session and rotates the refresh secret. Reuse of an old token revokes that session.
5. `POST /api/auth/logout` revokes the database session and removes all authentication cookies.
6. `GET /api/auth/me` verifies both the access token and the active database session before returning an explicit public user shape.

The TTL values are configurable through `ACCESS_TOKEN_TTL_MINUTES` and `SESSION_TTL_HOURS`. The access and refresh signing/HMAC secrets must be different and at least 32 characters. Production startup fails if either secret or `DATABASE_URL` is missing.

## Password reset and password change

- `POST /api/auth/password/forgot` stores a `PasswordResetToken` and emails a link of the form `<WEB_URL>/reset-password#token=...`. The token is in the URL fragment so it is not sent to servers or written to access logs, and the page removes it from the address bar after reading it.
- The token is `<uuid>.<256 random bits>`. Only an HMAC-SHA256 digest (domain-separated from refresh tokens) is stored. It expires after 60 minutes (`PASSWORD_RESET_TTL_MINUTES`).
- Requesting a new link invalidates earlier unused links. The token is marked used with a conditional update inside the same transaction that changes the password, so it cannot be used twice, even by two simultaneous requests.
- A successful reset revokes **every** session of that user. A successful password change revokes every session **except** the current one.
- The forgot endpoint never reveals whether an email is registered, and the email is sent in the background so response time does not reveal it either. Email failures are logged, never returned.
- Local email goes to Mailpit (`http://localhost:8025`); hosted environments use Brevo (see `brevo-email.md`).

## Profile

Each user has a `timezone` (IANA name, default `UTC`) used to decide what counts as "today" for deadlines in later features. Registration also creates a private **Personal** workspace (organization with the user as owner) in the same transaction, so the app is usable immediately. The web app hides the organization switcher while a user has only one workspace.

## Cookie policy

All cookies use `SameSite=Lax`. Authentication cookies are `HttpOnly`. In local development they omit `Secure` so `http://localhost` works; production automatically adds `Secure`. `COOKIE_DOMAIN` is optional and cookies remain host-only when it is empty.

The refresh cookie is scoped to `/api/auth`, limiting where the browser sends the long-lived credential. The access and CSRF cookies use `/` because authenticated API calls and browser CSRF handling need them there.

## CSRF protection

`GET /api/auth/csrf` returns a random token and sets the same value in the readable `syncflow_csrf` cookie. Every state-changing request must send that value in `X-CSRF-Token`. A global guard performs a timing-safe comparison. CORS also allows credentials only from configured `CORS_ORIGIN` values.

This double-submit strategy is suitable because the web and API are same-site in the supported deployment model. If the frontend and API later move to unrelated sites, cookie and CSRF policy must be revisited together.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/auth/csrf` | Issue or return the CSRF token |
| `POST` | `/api/auth/register` | Create a user and session |
| `POST` | `/api/auth/login` | Verify credentials and create a session; limited to 5 attempts/minute per client |
| `POST` | `/api/auth/refresh` | Rotate the refresh secret and issue a new access token |
| `POST` | `/api/auth/logout` | Revoke the current session and clear cookies |
| `GET` | `/api/auth/me` | Return the authenticated public user |
| `PATCH` | `/api/auth/me` | Update the caller's own `name` and `timezone` (IANA name); other fields are rejected |
| `POST` | `/api/auth/password/forgot` | Request a reset email; always answers `202`, whether or not the account exists; 5/minute per client |
| `POST` | `/api/auth/password/reset` | Set a new password with a reset token; `204`; 10/minute per client |
| `POST` | `/api/auth/password/change` | Change the password while signed in (needs the current password); `204`; 5/minute per client |

All errors use `{ statusCode, code, message, details?, timestamp, path }`. Password hashes and raw refresh tokens are never serialized in response bodies.

## Authorization boundary

The dashboard redirects unauthenticated users after the client checks the API session. This is a user-experience guard, not the security boundary. All protected data endpoints must use the backend session guard because users can call APIs without using the Next.js interface.

## Assumptions and tradeoffs

- Protected requests validate the database session as well as the JWT. This adds a database lookup, but enables immediate revocation and gives later tenant-aware authorization a reliable server-side boundary.
- Session records are retained after revocation for security analysis. A future scheduled retention job should remove expired/revoked records after the chosen audit window.
- Login throttling uses the client IP exposed to NestJS. A production reverse proxy must preserve the real client address and the API must be configured to trust only that proxy; otherwise many users may share one rate-limit bucket.
- The browser UI and API are expected to remain same-site. Cross-site hosting would require `SameSite=None; Secure` cookies and a reviewed CORS/CSRF design.
