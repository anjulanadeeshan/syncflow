# Performance and Security Audit

Date: 2026-11-28

## Scope

This audit covers the Next.js web application, NestJS API, authentication request flow, organization and project navigation, task list and Kanban interactions, production configuration, dependencies, and unused frontend code.

## Performance findings and changes

- The project page previously loaded task, member, and label data before mounting the Kanban board, which then made another board request. The compact task list is now the default view, and the board is loaded only when requested.
- Changing between list and board views previously retriggered task, member, and label requests. Presentation-only URL state is now excluded from the task query key.
- Every task filter or sort change previously fetched three resources. Project member and label metadata is now retained for the project page session, reducing these changes to one task-list request.
- Task and project pagination previously replaced existing content with a full loading state. Existing results now remain visible with a background updating state, and stale responses cannot replace newer results.
- Kanban moves previously performed a successful move request and then reloaded the complete board. The client now reconciles the authoritative placements returned by the move endpoint.
- Kanban drag-and-drop, task dialogs, label management, project creation, invitation, and workflow settings are split into lazy-loaded chunks.
- Dynamic route parameters are now resolved by server route components instead of extra client wrappers.
- Concurrent identical GET and CSRF-token requests are deduplicated in the web API client.
- Task list lookup and count operations use Prisma's batch transaction form instead of an interactive read transaction.
- API responses larger than 1 KB are compressed.

## Cleanup

- Removed the redundant `project-tasks-route.tsx` client wrapper.
- Removed unused `LoadingBlock` and `ErrorBlock` component exports and their unused icon import.
- No other files were deleted because the remaining route, module, migration, test, and documentation files are active or framework-discovered.

## Security changes

- Added standard API security headers with Helmet and browser-facing headers in Next.js.
- Disabled framework disclosure headers and marked API responses `Cache-Control: no-store`.
- Restricted CORS to validated exact HTTP(S) origins; wildcard origins are rejected because authentication uses cookies.
- Production startup now rejects missing CORS configuration, misspelled `NODE_ENV` values, development secrets, and placeholder secrets.
- Refresh-token requests are rate limited in addition to the existing login rate limit.
- CSRF failures caused by a rotated or stale token are recovered by obtaining a new token and retrying once; the server remains the source of validation.
- Local environment files remain ignored. A tracked-file scan found no Supabase password or Brevo key.

## Verification

- API unit tests: 14 passed.
- API integration tests: 33 passed.
- Web ESLint: passed.
- NestJS production build: passed.
- Next.js production build and TypeScript validation: passed.
- API security-header smoke test: passed.

## Remaining operational items

- The installed Node.js 24.12.0 is below the repository requirement of 24.15.0. Upgrade Node before production work.
- Windows Application Control blocks OXLint's native executable on this machine. API build, TypeScript compilation, and tests pass, but the API lint command requires the policy or trusted-binary issue to be resolved.
- `npm audit` reports three related high-severity entries through Prisma CLI/config's pinned `effect@3.20.0`. The available automated fix downgrades Prisma across a major boundary, so it was not applied. Recheck when Prisma publishes a compatible patched dependency.
- Integration tests emit a PostgreSQL client deprecation warning about concurrent `client.query()` usage. Tests pass, but this should be rechecked when upgrading Prisma's PostgreSQL adapter or `pg`.
- Real production latency should be measured from the deployment region. Keep the API and PostgreSQL/Supabase region close to each other; remote database round trips will dominate request time otherwise.

## Follow-up: login failure and latency (2026-12-11)

- Login returned "An unexpected error occurred." because the Supabase pooler rejected every connection with `FATAL (ENOTFOUND) tenant/user postgres.<project-ref> not found`. That means the Supabase project is paused, deleted, or the `DATABASE_URL` points at the wrong project or region. The fix is in Supabase (restore the project, or update `DATABASE_URL` and `DIRECT_URL`), not in the code.
- The API exception filter used to swallow unexpected errors without logging them. It now logs every 5xx with its stack trace, and returns `503 DATABASE_UNAVAILABLE` when the database cannot be reached (`src/common/http/database-error.ts`).
- The pg pool now keeps idle connections for 5 minutes instead of pg's 10-second default, and gives up on a connection attempt after 10 seconds. Opening a connection to the remote pooler costs about 1.3 s, so the old default added that cost to most requests that followed a short pause.
- Measured TCP round trip from the development machine to `aws-1-ap-southeast-2` is about 200 ms. Each authenticated request makes 3–6 sequential queries (session, organization membership, project membership, data), so a page load costs at least 0.6–1.2 s even with warm connections.


## Follow-up: per-request query reduction (2026-12-12)

Measured by counting statements sent to Postgres for one request each, on a
fresh account (local database, session cache warm after the first call).

| Request | Queries before | Queries after |
| --- | --- | --- |
| `GET /auth/me` | 2 | 0 |
| `GET /organizations` | 4 | 1 |
| `GET /organizations/:org/projects` | 6 | 3 |
| `GET .../projects/:project` | 12 | 2 |
| `GET .../projects/:project/tasks` | 15 | 4 |
| `GET .../tasks/:task` | 12 | 2 |
| `GET .../projects/:project/board` | 15 | 2 |
| `GET /me/tasks` | 5 | 2 |

Each query was one network round trip, so against the former remote database
(about 200 ms away) a project page dropped from roughly 2.5 s to under 0.5 s.

What changed:

1. **Joined relation loading.** Prisma 7 loads `include`/`select` relations with
   one extra query per relation level by default. The hot reads (session and
   user, project access checks, project details and list, task list and detail,
   board) now pass `relationLoadStrategy: 'join'`, which needs the
   `relationJoins` preview feature in the generator block of `schema.prisma`.
2. **Short-lived session cache** (`modules/auth/session-cache.ts`, 15 s). The
   session check no longer touches the database on most requests. Logout,
   refresh-token reuse, password reset and change, and profile edits invalidate
   the cache immediately **on the instance that handled them**. With several API
   instances another instance may honour a revoked session for up to 15 s, so
   keep `SESSION_CACHE_TTL_MS` small, or replace the cache with Redis when
   scaling out.
3. **Authorization is not cached.** Organization and project membership checks
   still hit the database on every request so permission changes apply at once.

Tests: unit tests for the cache, plus e2e tests that prime the cache and then
prove logout, password change and profile edits take effect on the very next
request.

Not done: the checks in the guard and the service still look up project
membership twice on some routes; merging them needs the guard to hand its result
to the service.
