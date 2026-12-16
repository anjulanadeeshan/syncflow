# Plan B: one Next.js app on Vercel, no separate API

Status: **Phases 0–4 done** on branch `plan-b/next-api`; every `/api` route is now served by Next.js. Phase 5 (tests and CI) is next. Written 2026-12-16.

## Goal

Host SyncFlow as **one Vercel project plus the Neon database**, with no Render service, no Brevo account and no
credit card. The NestJS API (`apps/api`) is moved into the Next.js app (`apps/web`) as route handlers, and email
sending is removed.

What stays the same for users: every page, login with cookies, projects, tasks, board, learning, skills,
certificates, share links, and the same security rules (validation, permissions, CSRF, rate limits).

What goes away: forgot-password emails, invitation emails, Swagger docs at `/api/docs` (can come back later), the
Render service and the Brevo setup.

## Why this is safe to do step by step

Two facts about the current code make a gradual move possible:

1. **The frontend talks to the API through one function.** Every file in `apps/web/src/lib/*/api.ts` calls
   `apiRequest()` in `apps/web/src/lib/auth/api.ts`, which uses `NEXT_PUBLIC_API_URL`. If the new route handlers
   keep the **same URLs and the same JSON shapes**, no page or component has to change.
2. **Next.js checks its own routes before rewrites.** `next.config.ts` already forwards `/api/*` to the API through
   `API_PROXY_TARGET`. Once a route file exists under `apps/web/src/app/api/...`, Next.js answers it itself and only
   the routes not yet moved are forwarded to NestJS. So each module can be moved, tested and committed on its own,
   and the app works at every step.

For this to work, the new auth code must accept the sessions NestJS creates and the other way round: same cookie
names, same JWT issuer and audience, same secrets, same `sessions` table.

## Current size (what has to move)

| Part | Size |
|---|---|
| API modules + common code (no tests) | about 11,000 lines |
| Services (business logic, mostly Prisma calls) | about 6,600 lines, moved almost unchanged |
| Controllers (become route handlers) | about 1,500 lines |
| DTOs (become zod schemas) | about 1,400 lines |
| Endpoints | about 115 in 16 controllers |
| Database | 29 Prisma models, 13 migrations, kept as they are |
| API e2e tests | 13 files, 81 test cases |
| Browser tests (Playwright) | 3 spec files, kept and used as the final check |

Rough effort: **2–3 weeks part-time.** Most of the time goes into moving controllers and DTOs and rewriting the e2e
test setup. The services themselves change very little.

## Main design decisions

| Topic | Today (NestJS) | Plan B (Next.js) |
|---|---|---|
| HTTP layer | Controllers + decorators | Route handlers in `src/app/api/**/route.ts` |
| Business logic | Injectable services | Plain TypeScript modules in `src/server/modules/<name>/`, same function bodies |
| Dependency injection | Nest DI | Plain imports; one shared Prisma client |
| Validation | class-validator DTOs | **zod** schemas, same error shape (`VALIDATION_FAILED`, `details: [{ field, messages }]`) |
| Errors | `ApiExceptionFilter` + Nest exceptions | Own `ApiError` class + one `toErrorResponse()`; same `{ statusCode, code, message }` body |
| Auth guard | `SessionAuthGuard` | `withAuth()` inside a shared `route()` wrapper |
| Permissions | Organization/project permission guards | `requireOrganizationPermission()` / `requireProjectPermission()` called by the wrapper; `permissions.ts` and `role-permissions.ts` copied as they are |
| CSRF | `CsrfGuard` (double-submit cookie) | Same check in the wrapper for every non-GET request |
| Rate limiting | `@nestjs/throttler`, in memory | **Postgres table**, because serverless instances don't share memory (see below) |
| Session cache | In memory, 15 s | Kept. Per instance only, which was already the documented trade-off for several instances |
| Security headers | helmet | `headers()` in `next.config.ts` (already has most), plus `Cache-Control: no-store` set by the wrapper |
| Compression | `compression` middleware | Done by Vercel |
| Swagger | `/api/docs` | Removed for now; optional later with `zod-to-openapi` |
| Email | nodemailer / Brevo | **Removed** (phase 1) |
| Prisma | `apps/api/prisma` | Moved to `apps/web/prisma`; generated client in `apps/web/src/generated/prisma` |
| Hosting | Vercel (web) + Render (API) | Vercel only, function region next to Neon (Singapore) |

### Request wrapper

All route handlers go through one helper so the security rules can't be forgotten on a single route:

```ts
// apps/web/src/server/http/route.ts (sketch)
export const POST = route({
  auth: true,                                  // session cookie required
  csrf: true,                                  // default for non-GET
  projectPermission: PROJECT_PERMISSIONS.UPDATE,
  body: createTaskSchema,                      // zod
  rateLimit: { key: 'create-share', limit: 10, windowMs: 60_000 },
  handler: async ({ user, params, body }) => tasks.create(user.id, params, body),
});
```

The wrapper reads cookies from `request.cookies` (not `next/headers`), so tests can call the exported handler
directly with a `new NextRequest(...)` and don't need a running server.

### Rate limiting without shared memory

On Vercel, each request can run in a different instance, so an in-memory counter does not stop someone guessing
passwords. The plan adds one small table:

```prisma
model RateLimitHit {
  key       String   @db.VarChar(200)  // e.g. "login:<ip>"
  windowStart DateTime @map("window_start")
  count     Int
  @@id([key, windowStart])
  @@map("rate_limit_hits")
}
```

One `INSERT ... ON CONFLICT DO UPDATE SET count = count + 1 RETURNING count` per protected request (login, refresh,
change password, share-link create, public share view). Old rows are deleted now and then by the same query path.
No extra service is needed. If it ever becomes a bottleneck, the same interface can switch to Upstash Redis.

The client address comes from Vercel's `x-forwarded-for` header (Vercel sets it itself). This must be checked on
the real deployment with the same two-address test used for Render.

### Prisma on Vercel

- One `PrismaClient` stored on `globalThis` so hot reload and warm instances reuse it.
- `DATABASE_URL` = Neon **pooled** connection string (host with `-pooler`); `DIRECT_URL` = direct string, used only
  for migrations.
- Keep `@prisma/adapter-pg` with a small pool (`max: 3`). Switching to `@prisma/adapter-neon` is an option if
  connection setup turns out slow.
- `export const runtime = 'nodejs'` on all API routes (Argon2 and Prisma need Node, not the Edge runtime).

## Phases

Each phase ends with tests passing, a commit, and a working app.

### Phase 0 – Preparation (½ day)

- Create branch `plan-b/next-api`.
- Write ADR `docs/adr/0006-api-inside-nextjs.md` (why: one host, no card, no sleeping API; cost: rewrite of the HTTP
  layer, Swagger removed).
- Add dependencies to `apps/web`: `@prisma/client`, `@prisma/adapter-pg`, `pg`, `prisma` (dev), `argon2`, `jose`,
  `zod`, `server-only`, `vitest` (dev).

### Phase 1 – Remove email (done in NestJS first, ½–1 day)

Small and safe to do before the move, so less code has to be ported.

- Delete `infrastructure/mail/*`, `invitation-mailer.service.ts` and their tests; remove `nodemailer`.
- **Password reset:** remove `POST /auth/password/forgot` and `/auth/password/reset`, the `forgot-password` and
  `reset-password` pages and the "Forgot password?" link. Signed-in users still use change password in Account
  settings. Leave the `password_reset_tokens` table for a later cleanup migration (dropping it is optional).
- **Invitations:** creating an invitation returns the accept link once, and the invite dialog shows it with a Copy
  button. Accepting stays the same.
- Remove `MAIL_*`, `SMTP_*`, `BREVO_*` from env validation, `.env.example`, `render.yaml`, docker-compose
  (`mailpit`), root scripts (`mail:up`, `dev:services`), `docs/brevo-email.md`.
- Update and run API unit + e2e tests and browser tests.

### Phase 2 – Server foundation inside Next.js (2–3 days)

- Move `apps/api/prisma` (schema + migrations) and `prisma7.config.ts` to `apps/web`. Point root scripts
  (`db:migrate`, `db:seed`, `prisma:generate`, `postinstall`) at `@syncflow/web`. NestJS temporarily imports the
  generated client from the new place, so both apps share one schema during the move.
- `src/server/env.ts`: zod-checked environment, same rules as `config/environment.ts` minus mail/CORS/proxy settings.
- `src/server/db.ts`: Prisma singleton.
- `src/server/http/`: `ApiError`, `toErrorResponse()` (port of `api-exception.filter.ts` and
  `database-error.ts`), `route()` wrapper, zod error formatting, client IP helper, rate limiter + migration for
  `rate_limit_hits`.
- Every file in `src/server/` starts with `import 'server-only'` so server code can never end up in the browser.
- Unit tests for the wrapper: validation error shape, 401 without session, 403 on bad CSRF, 429 after the limit.

**As built (differs from the list above):**

- The one schema generates two clients (`generator client` for the web app, `generator apiClient` for NestJS), so
  no NestJS import had to change. Delete `apiClient` in phase 6.
- `route()` is created by `createRoute({ authenticate, rateLimiter })`; phase 3 supplies `authenticate`.
- `db:seed` stays in `apps/api` until the password service has moved.
- Do not add `export const runtime` to route files: Next.js rejects it with `cacheComponents`, and Node is the default.
- `argon2` and `jose` are added in phase 3.
- Until the API is removed, Prisma scripts fall back to `apps/api/.env`. The running Next server does not, so phase 3
  needs the server variables in `apps/web/.env.local` (same secrets as the API, or sessions will not be shared).

### Phase 3 – Auth (2–3 days)

Port `token.service`, `password.service`, `cookie.service`, `session-cache`, `auth.service` (without email parts)
and the auth routes:

| Route | File |
|---|---|
| `GET /api/auth/csrf` | `app/api/auth/csrf/route.ts` |
| `POST /api/auth/register`, `login`, `refresh`, `logout` | `app/api/auth/<name>/route.ts` |
| `GET`/`PATCH /api/auth/me` | `app/api/auth/me/route.ts` |
| `POST /api/auth/password/change` | `app/api/auth/password/change/route.ts` |

Check: log in through Next, then call a route still served by NestJS (and the reverse). Both must accept the
session. Port `auth.e2e-spec.ts` and `auth-password.e2e-spec.ts`.

**As built:** the proxy rewrite is now a `fallback` rewrite, so dynamic route files take priority over it in phase 4.
The NestJS auth routes stay until phase 6 (other API tests sign in through them) but Next answers first. After a
sign-out or password change in Next, NestJS may still accept that session for up to 15 s.

### Phase 4 – Move the modules (6–9 days)

One module per commit, in this order (read-only and low-risk first):

| # | Module | Nest controller path(s) | Next route folder |
|---|---|---|---|
| 1 | Health | `health` | `app/api/health/{,live,ready}` |
| 2 | Dashboard | `me` (dashboard) | `app/api/me/...` |
| 3 | Authorization | (guards + services, no routes) | `src/server/modules/authorization/` |
| 4 | Organizations + invitations | `organizations`, `invitations` | `app/api/organizations/...`, `app/api/invitations/...` |
| 5 | Projects + templates | `organizations/:organizationId/projects`, `project-templates` | `app/api/organizations/[organizationId]/projects/...`, `app/api/project-templates` |
| 6 | Tasks + labels | `.../projects/:projectId` (tasks), `.../labels` | `.../projects/[projectId]/tasks/...`, `.../labels/...` |
| 7 | Board | `.../projects/:projectId/board` | `.../projects/[projectId]/board/...` |
| 8 | Collaboration | `.../tasks/:taskId` (comments, activity) | `.../tasks/[taskId]/...` |
| 9 | Project work + share links | `.../projects/:projectId` (milestones, notes, logbook, time, links, share-links), `me/timer`, `share` | matching folders + `app/api/share/[token]` |
| 10 | Learning | `me` (courses, skills, certificates, study) | `app/api/me/...` |

For each module:

1. Copy services into `src/server/modules/<name>/`, remove decorators, take `prisma` from `db.ts`, swap Nest
   exceptions for `ApiError` with the **same codes**.
2. Turn each DTO into a zod schema with the same limits and messages.
3. Write the route files through `route()`, with the same permissions as the controller.
4. Port that module's e2e tests and unit tests; run them plus the browser tests.
5. Commit. The proxy keeps serving every module not moved yet.

Watch out for: query-string parsing (pagination, filters, `my-tasks` query), `ParseUUIDPipe` checks on path params,
HTTP status codes set with `@HttpCode` (204, 202), headers on the public share route (`X-Robots-Tag`,
`Referrer-Policy`), and optimistic-locking `version` fields on tasks and board columns.

**How it went.** All modules were moved in one pass. Services were copied with only their imports and decorators
changed, so the business logic is the same code. Two small stand-ins keep it that way until `apps/api` is removed:
`src/server/nest-compat.ts` (the Nest exception names, `Logger`, `ConfigService`) and `src/server/services.ts`
(builds each service on first use). The old API's integration tests now run against the route files from
`apps/web/test/api/` through `test/app-server.ts`.

Behaviour differences: a wrong method on an existing path answers 405 (was 404), and validation messages are worded
slightly differently (the codes and field names are the same).

### Phase 5 – Tests and CI (2 days, partly done during phase 4)

- Unit tests (`*.spec.ts` next to the code) run with Vitest in `apps/web`.
- API e2e tests move to `apps/web/test/api/` and call the route handlers directly with `NextRequest` against the
  local Postgres test database (`prepare-database.mjs` moves too).
- CI: one job for web (lint, types, unit, API tests with a Postgres service, build), one browser job that starts
  only `next start`.
- Target: same number of test cases as today (81 API + browser specs), minus the email and Swagger cases.

### Phase 6 – Cut-over and cleanup (1–2 days)

- Remove `apps/api`, the `/api` rewrite and `API_PROXY_TARGET`, `render.yaml`, `TRUST_PROXY_HOPS`, `CORS_ORIGIN`.
- `NEXT_PUBLIC_API_URL` defaults to `/api`.
- Root `package.json`: `dev` runs only the web app; remove `concurrently` if unused.
- Update docs: `README.md`, `docs/architecture.md`, `docs/deployment.md`, `docs/authentication.md`, ADR index,
  and the tech stack in `AGENTS.md` (NestJS → Next.js route handlers; needs your OK since it's the project rules
  file). Move the useful rules from `apps/api/AGENTS.md` into `apps/web`.

### Phase 7 – Deploy to Vercel (½–1 day)

- Vercel project root: `apps/web`. Function region: **Singapore (`sin1`)**, next to the Neon database. If the
  functions run in the default US region, every database query crosses the Pacific and the app gets slow.
- Environment variables: `DATABASE_URL` (pooled), `DIRECT_URL`, `AUTH_ACCESS_SECRET`, `AUTH_REFRESH_SECRET`,
  `ACCESS_TOKEN_TTL_MINUTES`, `SESSION_TTL_HOURS`, `DATABASE_TRANSACTION_MAX_WAIT_MS`,
  `DATABASE_TRANSACTION_TIMEOUT_MS`, `WEB_URL`. Secrets are generated by you and entered only in the Vercel
  dashboard.
- Migrations: run `prisma migrate deploy` only for production builds (`VERCEL_ENV=production`), so preview
  deployments never change the production database. Optional: Neon's Vercel integration gives each preview its own
  database branch.
- Checks after deploy: health/ready, register, login, rate limit (6th bad login → 429, other address still 401),
  share link in a private window, browser tests against the deployed URL.

### Phase 8 – Optional improvements later

- Server components call `src/server` functions directly for first page load (no HTTP round trip): faster
  dashboard.
- OpenAPI docs generated from the zod schemas.
- Drop the unused `password_reset_tokens` table.

## Risks and how to handle them

| Risk | Plan |
|---|---|
| `argon2` is a native module | Works on Vercel's Node runtime; if the build fails, switch to `@node-rs/argon2`, which reads the same argon2id hashes, so no password resets are needed |
| Cold starts | About 1 s on Vercel vs about 1 min wake-up on free Render; Neon's free compute also sleeps after a few idle minutes and wakes in under a second |
| Vercel Hobby plan terms | Free plan is for personal, non-commercial use: fits a portfolio project |
| Function time limits | All SyncFlow requests are short database calls; no long jobs |
| Region mistake | Set `sin1` before the first production deploy and check response times |
| Rate limiting weaker than before | Postgres-backed limiter + test on the real host (phase 7) |
| Session revocation delay across instances | Up to 15 s, as already documented in `session-cache.ts`; lower the TTL if needed |
| Losing the "NestJS" line on the CV | Architecture stays layered (route → service → Prisma) and is explained in the ADR |
| Large change breaks something unnoticed | Strangler order, one module per commit, e2e and browser tests after each step |

## Not changing

- Database schema (except the new `rate_limit_hits` table and, optionally later, dropping password reset tokens).
- Page routes, components and `lib/*/api.ts` files.
- Cookie names, session lifetime, permissions model, share-link hashing.

## Open questions for you

1. Password reset: remove it completely, or later add a reset by admin/seed script for yourself?
2. Keep the organization invitation feature at all (with copy link), or hide it since organizations matter little to
   you?
3. Is dropping Swagger docs for now acceptable?
