# SyncFlow

[![CI](https://github.com/anjulanadeeshan/syncflow/actions/workflows/ci.yml/badge.svg)](https://github.com/anjulanadeeshan/syncflow/actions/workflows/ci.yml)

**A project and study planner for students.** SyncFlow tracks several projects at once, shows them on one dashboard, and keeps a final-year student's deadlines, time, weekly logbook and learning progress in a single place. It started as a multi-tenant task-management SaaS and is now tuned for personal use, with the organization features kept light.

![Dashboard across all projects](docs/screenshots/dashboard.png)

## What it does

| Area | Features |
| --- | --- |
| **Dashboard** | One view across every project: open, overdue and due-this-week counts, per-project progress and an on-track / at-risk / behind health badge, upcoming deadlines and milestones, a 14-day completion chart. |
| **My tasks** | Everything assigned to you across projects, grouped by Overdue / Today / This week / Later, with a Today tab. |
| **Projects** | Kanban board and list view, labels, priorities, comments and activity history. Start from a template: final-year project, dissertation, coursework, personal project or job search. |
| **Student tools** | Milestones with countdowns, start/stop time tracking, an auto-built weekly logbook with reflections (copy or download as Markdown), notes, reference links, and a **read-only, expiring, revocable supervisor link**. |
| **Learning** | Track Coursera or any other course with modules, study sessions, a streak and weekly goals; a certificates list with verification links; a skills matrix with a target-role gap check. |
| **Accounts** | Cookie-based sessions with rotation, profile and time zone, change password. |

| Project board | Milestones |
| --- | --- |
| ![Project board](docs/screenshots/project-board.png) | ![Milestones](docs/screenshots/milestones.png) |

| Learning | Supervisor view (no login) |
| --- | --- |
| ![Learning](docs/screenshots/learning.png) | ![Supervisor view](docs/screenshots/supervisor-view.png) |

More screenshots are in [docs/screenshots](docs/screenshots): time tracking, logbook, notes, skills and My tasks.

## Architecture

```mermaid
flowchart LR
    Browser["Next.js 16 web app<br/>(React 19, Tailwind 4)"] -->|"REST + HTTP-only cookies<br/>CSRF header on writes"| API["NestJS 12 modular API"]
    Supervisor["Supervisor<br/>(no account)"] -->|"GET /api/share/:token"| API
    API --> Prisma["Prisma 7 + pg adapter"]
    Prisma --> PG[("PostgreSQL 17")]
```

- **Moving to one app.** Every `/api` route is now served by Next.js (`apps/web/src/app/api`, logic in `apps/web/src/server`). `apps/api` is kept until the cut-over described in [planB.md](planB.md).
- **Modular monolith.** One NestJS app with feature modules (`auth`, `organizations`, `projects`, `tasks`, `board`, `collaboration`, `dashboard`, `learning`, `project-work`, `health`). Controllers stay thin; business rules live in services.
- **Security by default.** Argon2id password hashing, rotating refresh sessions, CSRF protection, rate limiting on sensitive routes, strict input validation, and authorization checked on the server for every project route. Share-link tokens are stored only as hashes.
- **Personal data is user-scoped.** Learning data belongs to a user, not an organization, and every query filters by the signed-in user.
- Decisions and trade-offs are recorded in [docs/adr](docs/adr). Longer design notes: [architecture](docs/architecture.md), [authentication](docs/authentication.md), [authorization](docs/authorization.md), [project work](docs/project-work.md), [learning](docs/learning.md), [performance and security audit](docs/performance-security-audit.md).

## Tech stack

| Layer | Choice |
| --- | --- |
| Web | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| API | NestJS 12, TypeScript (ESM), class-validator, OpenAPI via `@nestjs/swagger` |
| Data | PostgreSQL 17, Prisma 7 migrations |
| Tests | Vitest unit and Supertest integration tests, Playwright browser tests with axe accessibility checks |
| Tooling | npm workspaces, GitHub Actions, Docker Compose for local services |

## Quick start

Prerequisites: Node.js 24.15+ (`22.22.3+` also works), npm 10+, and Docker Desktop.

```powershell
npm install
Copy-Item .env.example .env
Copy-Item apps/web/.env.example apps/web/.env.local
Copy-Item apps/api/.env.example apps/api/.env
```

Edit `apps/api/.env` and replace the three `*_SECRET` values with different random strings of at least 32 characters. Then:

```powershell
npm run db:up             # PostgreSQL
npm run db:migrate:deploy # create the tables
npm run db:seed           # optional: a demo account with realistic data
npm run dev               # web on :3000, API on :3001
```

Open <http://localhost:3000>. The seed signs you in as `demo@syncflow.local`; set `SEED_DEMO_PASSWORD` to choose its password, otherwise one is generated and printed once. The seed refuses to run in production.

| URL | What |
| --- | --- |
| <http://localhost:3000> | Web app |
| <http://localhost:3001/api/docs> | Interactive API docs (OpenAPI JSON at `/api/docs/openapi.json`; off in production) |
| <http://localhost:3001/api/health/ready> | Readiness check (database). `/api/health/live` is the liveness check. |

## Testing

```powershell
npm test                 # unit tests
npm run test:e2e         # API integration tests against a separate syncflow_test database
npm run test:browser     # Playwright + axe against the running app (start `npm run dev` first)
npm run lint
npm run build
```

Browser tests create throwaway accounts, so they are safe to run against the development database. Locally they use your installed Chrome; set `CI=true` to use Playwright's Chromium (`npx playwright install chromium`). To refresh the README screenshots, seed the demo account, set `SEED_DEMO_PASSWORD` to its password and run `npm run test:screenshots`.

CI (`.github/workflows/ci.yml`) runs lint, type checks, unit tests, API integration tests, builds, and the browser suite on every push and pull request.

## Repository structure

```text
syncflow/
|-- apps/
|   |-- web/        # Next.js app (src/app routes, src/components, src/lib API clients,
|   |               #   src/server, prisma/ schema and migrations)
|   |-- api/        # NestJS app (src/modules/*, test/ integration tests)
|   `-- e2e/        # Playwright browser tests and README screenshot script
|-- docs/           # Requirements, architecture, feature docs, ADRs, screenshots
|-- docker-compose.yml
`-- package.json    # npm workspaces and root commands
```

## Roadmap

Done: dashboard and My tasks, templates, milestones, time tracking, logbook, supervisor link, notes and links, learning tracker, certificates and skills, OpenAPI docs, browser tests with accessibility checks.

Planned (see [docs/personal-development-plan.md](docs/personal-development-plan.md)): reminders and a calendar view, recurring tasks, a command palette, a public portfolio profile, Dockerfiles for the full stack, and a hosted demo (see [docs/deployment.md](docs/deployment.md)).

## Environment variables

| File | Variable | Purpose |
| --- | --- | --- |
| Root `.env` | `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | Docker PostgreSQL settings |
| `apps/api/.env` | `PORT`, `CORS_ORIGIN` | API port and credentialed browser origins |
| `apps/api/.env` | `DATABASE_URL`, `DATABASE_URL_TEST` | Development and isolated integration-test databases |
| `apps/api/.env` | `DATABASE_USE_LIBPQ_SSL_COMPAT` | Optional local TLS compatibility for the `pg` Prisma adapter |
| `apps/api/.env` | `DIRECT_URL` | Optional direct or session-mode migration connection; defaults to `DATABASE_URL` |
| `apps/api/.env` | `DATABASE_TRANSACTION_MAX_WAIT_MS`, `DATABASE_TRANSACTION_TIMEOUT_MS` | Prisma transaction limits, including hosted pooler cold starts |
| `apps/api/.env` | `AUTH_ACCESS_SECRET`, `AUTH_REFRESH_SECRET` | Separate access signing and refresh HMAC secrets |
| `apps/api/.env` | `ACCESS_TOKEN_TTL_MINUTES`, `SESSION_TTL_HOURS` | Session lifetime controls |
| `apps/api/.env` | `INVITATION_TOKEN_SECRET`, `INVITATION_TTL_HOURS` | Invitation token hashing and expiry |
| `apps/api/.env` | `WEB_URL` | Base address used in invitation links |
| `apps/api/.env` | `COOKIE_DOMAIN` | Optional production cookie domain; blank means host-only |
| `apps/web/.env.local` | `NEXT_PUBLIC_API_URL`, `API_PROXY_TARGET` | `/api`, and where routes not yet moved are forwarded |
| `apps/web/.env.local` | `DATABASE_URL`, `AUTH_*_SECRET` | Used by the routes served by Next.js; must match `apps/api/.env` |

Real environment files are ignored by Git. Commit only `.env.example` templates. See `docs/authentication.md` for session security and `docs/organization-management.md` for tenant and invitation policy.

SyncFlow sends no email. Invitations produce a link you copy and send yourself, and a forgotten password cannot be reset (signed-in users can change it under Account).
