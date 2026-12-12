# SyncFlow — Personal & Portfolio Development Plan

Status: **DRAFT FOR REVIEW. Nothing in this document has been implemented.**
Date: 2026-12-11
Progress: **Phase A complete** (A1–A6 on 2026-12-11, A7–A8 on 2026-12-12). **Phase B core implemented** on 2026-12-12; see the status note under Phase B.
Related: `requirements.md` (original MVP scope), `development-plan.md` (original 12-week plan, MVP phases 0–6 are largely built).

## 1. Purpose and direction

SyncFlow started as a multi-tenant SaaS for teams. It is now a **personal productivity platform and a portfolio piece** for a final-year student. That changes what matters:

| Before | Now |
| --- | --- |
| Many users, many organizations | One person (plus the occasional supervisor or teammate) |
| Team collaboration, roles, invitations | Personal planning, deadlines, progress, learning |
| Org admin features | De-emphasised (see section 3) |
| Judged by completeness of SaaS features | Judged by **usefulness to me** and **what it shows an employer** |

Two goals drive every item below:

1. **Useful daily.** If I don't open it every day, it fails as a personal tool.
2. **Demonstrable.** A recruiter should understand the value in five minutes from a live demo, a README and a public profile page.

## 2. Where the project stands today

Built and working (verified by reading the code, tests and docs):

- Auth: register, login, logout, refresh rotation, CSRF, rate limiting, Argon2id.
- Organizations, members, roles, email invitations (Brevo or SMTP).
- Projects with members and roles, archive, default workflow columns.
- Tasks: priorities, due dates, assignees, subtasks, labels, text search (trigram), filters, optimistic-concurrency versioning.
- Kanban board with drag-and-drop, column management, ranked ordering.
- Comments and an activity log.
- 52 API endpoints, e2e tests per module, security headers, compression.

**Gaps relevant to this plan:**

| Gap | Why it matters now |
| --- | --- |
| No cross-project view. The dashboard shows one workspace card. | This is the main thing requested. |
| No password reset, no profile editing (`AUTH-03`, `AUTH-04` are unbuilt). | Basic expectation, and a lockout risk for a personal tool. |
| Tasks have no start date, estimate or time tracking. | Needed for planning and progress. |
| Nothing for courses, certificates or skills. | Second main request. |
| No CI (`.github/` is missing), no seed/demo data, no browser (Playwright) tests. | Weak portfolio signal. |
| Everything assumes organizations exist. | Friction for a single user (section 3). |
| API is slow against a remote DB (about 200 ms per query round trip). | A dashboard that aggregates many projects must not make this worse (section 5). |
| `test/auth.e2e-spec.ts` lines 68 and 71 have TypeScript errors. | Small cleanup. |

## 3. Handling the organization part (kept light, as requested)

**Decision proposed: keep the multi-tenant data model, hide it from the UI.** Removing it would break working features and the tenant-isolation tests, and "multi-tenant" is itself a good portfolio talking point. But the user should hardly see it.

| Change | Effort |
| --- | --- |
| On registration, auto-create a private workspace named "Personal" and select it. | S |
| Hide the organization switcher and the "Organizations" nav item when the user has only one workspace. | S |
| Make "Organizations" a small section under Settings (create another workspace, invite a supervisor or teammate). | S |
| Do not build any new organization features: no billing, usage limits, admin console, or audit UI. | none |

Effort scale used throughout: **S** under 1 day, **M** 1–3 days, **L** 3–7 days, **XL** over 1 week.

## 4. Feature roadmap

### Priority summary

| Priority | Meaning | Items |
| --- | --- | --- |
| **P0 Must** | Needed for the stated goals | Foundations, cross-project dashboard, My Tasks/Today, Skills and Learning, demo data, CI |
| **P1 Should** | Strong value for a student and a portfolio | Project templates and milestones, time tracking and logbook, supervisor share link, public profile, reminders |
| **P2 Could** | Nice if time allows | Calendar view, recurring tasks, notes, command palette, resume export |
| **Won't (for now)** | Out of scope | Billing, AI features, video calls, sprints/estimation ceremonies, org admin tooling, usage limits, real-time multi-user sync |

---

### Phase A — Foundations and quick wins (P0, about 1 week)

| # | Item | Effort | Notes |
| --- | --- | --- | --- |
| A1 | ✅ Local development environment (Docker Postgres, `.env` for local, Mailpit) | S | Already supported; Supabase project is gone. |
| A2 | ✅ Fix `auth.e2e-spec.ts` type errors; confirm all e2e tests pass on a clean local DB | S | |
| A3 | ✅ Password reset (email, single-use hashed token, expiry, revokes sessions) | M | Implements `AUTH-03`. Needs a `PasswordResetToken` table. |
| A4 | ✅ Profile page (name, avatar initials/colour, timezone, change password) | S | Implements `AUTH-04`. Timezone matters for "due today". |
| A5 | ✅ Auto-create "Personal" workspace and hide org UI for single-workspace users | S | Section 3. |
| A6 | ✅ GitHub Actions CI: install, lint, type-check, unit tests, e2e against a Postgres service, build | M | Biggest portfolio-signal gain for the effort. |
| A7 | ✅ Seed script with realistic demo data (see Phase G) | M | Used for screenshots and the live demo. |
| A8 | ✅ Reduce per-request queries in the auth guard and permission checks (combine session and membership lookups, short in-memory cache) | M | Pays off for every later feature. |

**Exit gate:** a clean clone runs locally in under 10 minutes using the README, CI is green, and I can register, reset a password and log in.

---

### Phase B — Cross-project dashboard and "My Work" (P0, about 1–1.5 weeks)

> **Status (2026-12-12): B1–B3 implemented; demo data via `npm run db:seed`.** `GET /api/me/dashboard` and `GET /api/me/tasks`, dashboard UI, My Tasks with a Today view, project status/colour/pin/dates, and `completedAt` tracking. Milestones now appear on the dashboard (Phase C). Not yet done from this phase: quick-add shortcut, per-project overview tab, `startDate`/`estimateMinutes` editing on tasks (columns exist), and `EXPLAIN` index review.

This is the centre of the plan. **Single-user view across all projects I belong to**, in one screen.

#### B1. Dashboard home (`/dashboard`)

| Widget | What it shows | Source |
| --- | --- | --- |
| Summary cards | Active projects, open tasks, overdue tasks, due this week, completed this week | Aggregate counts |
| Project progress list | Every project: progress bar (done / total), overdue count, next deadline, health badge | Per-project grouped counts |
| Due today and overdue | My tasks that need attention now, with project key and priority | Task query |
| Upcoming deadlines | Next 14 days, across projects, grouped by day | Task and milestone query |
| Workload by priority | Small bar chart of open tasks by priority | Grouped count |
| Completion trend | Tasks completed per day over the last 30 days (needs a `completedAt` field, see data model) | Grouped count |
| Recent activity | Last 10 events across projects | Activity log |
| Learning snapshot | Active courses with progress, current study streak, hours this week (from Phase D) | Learning tables |

**Project health badge** (simple, explainable rule, not AI): *On track* = no overdue tasks and progress is at or above the time elapsed; *At risk* = 1–2 overdue or progress behind schedule; *Behind* = more than 2 overdue, or the target date has passed with open tasks. Only applies when a project has start and target dates.

#### B2. "My Tasks" (`/my-tasks`) and "Today"

- One list of tasks assigned to me **across all projects**, with filters (project, priority, due state, label, status) and grouping (by project, by due date, by priority).
- A **Today** view: due today, overdue, and tasks I pinned to today. This is the daily-driver screen.
- Quick add task from anywhere (keyboard shortcut and a button). Defaults to my last-used project.

#### B3. Project-level additions

| Field or feature | Why |
| --- | --- |
| Project `startDate`, `targetDate`, `color`, `status` (Planning, Active, On hold, Completed), `pinned` | Needed for health, sorting and the portfolio view |
| Task `startDate`, `completedAt`, `estimateMinutes` | Needed for trends, timelines and workload |
| Project overview tab: progress, burndown-style chart, members, recent activity, milestones | Per-project version of the dashboard |

#### Technical approach (important for speed)

- **One endpoint per screen**, not many small calls: `GET /api/me/dashboard` returns every widget's data in a single response. This matters because each query costs one DB round trip; fewer HTTP calls plus a few `groupBy` queries run in parallel (`Promise.all` inside one transaction-less read) keeps it fast.
- Compute counts in SQL (`groupBy`, `count`), never by loading tasks into memory.
- Add indexes as needed (for example `tasks(assignee, dueDate)` via `task_assignees`, and `tasks(projectId, status, archivedAt)` already exists). Measure with `EXPLAIN` before adding.
- Authorization: the dashboard only includes projects where the user has a **project membership** (same rule as today, per `PROJ-04`). No new permission model needed.
- Cache the response client-side for about 30 seconds and refetch on focus.

**Exit gate:** with the seed data, the dashboard loads in under 1 second locally, shows correct numbers for at least 4 projects, and has an e2e test proving it never includes projects the user isn't a member of.

---

### Phase C — Student-focused project features (P1, about 1.5–2 weeks)

> **Status (2026-12-14): C1–C7 implemented** (templates, milestones, time tracking, weekly logbook, supervisor share link, notes, links and references) plus the dashboard Milestones card. Documented in `docs/project-work.md`. **Still to do:** PDF export of the logbook, Markdown rendering of notes, and a start-timer button in the task panel.

| # | Feature | Effort | Why it helps a final-year student |
| --- | --- | --- | --- |
| C1 | **Project templates**: Final Year Project, Dissertation or Thesis, Coursework Assignment, Personal Project, Job Search. Each pre-creates columns, labels and starter tasks. | M | Starts a project in seconds; shows product thinking. |
| C2 | **Milestones**: dated checkpoints per project (proposal, literature review, interim report, demo, viva, final submission) with a countdown and a "days left" badge on the dashboard. | M | Final-year work is deadline-driven. |
| C3 | **Time tracking**: start/stop timer on a task, manual entry, daily and weekly totals per project. | M | Feeds the logbook and workload views. |
| C4 | **Weekly log / logbook**: auto-generated weekly summary (tasks completed, time spent, milestones hit) with a free-text reflection. Export to Markdown or PDF. | M | Many universities require a supervisor logbook. |
| C5 | **Supervisor share link**: a read-only, expiring, revocable link to one project's progress (no login). Shows milestones, progress and the weekly log. | M | Real use case, and a strong security-design talking point. |
| C6 | **Notes**: Markdown notes attached to a project or task (meeting notes, research notes, references). | M | Keeps research next to the work. |
| C7 | **Links and references** on a project (papers, repos, docs). | S | Lightweight alternative to file uploads. |

Authorization notes:
- The share link uses a random token stored **hashed**, scoped to one project and one set of read-only fields, with an expiry and a revoke button. It must never expose comments, other projects or member emails.
- File uploads are deliberately not in this phase. If needed later, `requirements.md` `ADV-03` rules apply (private storage, validation, size limit).

---

### Phase D — Skills and learning (P0 core, P1 extras, about 1.5–2 weeks)

> **Status (2026-12-12): D1–D4 implemented; demo data via `npm run db:seed`.** API under `/api/me` (`courses`, `study-sessions`, `learning-goals`, `certificates`, `skills`, `skill-roles`), pages `/learning`, `/learning/courses/[id]`, `/skills`, `/certificates`, and the dashboard Learning card. Documented in `docs/learning.md`. Deferred: certificate file uploads, public visibility (Phase F), linking skills to projects, custom target roles, turning modules into tasks.

This is the **personal skills improvement section** (for example Coursera courses and certificates). It is **personal data, not organization data**: owned by one user, not tied to a workspace, visible only to that user unless they opt in to the public profile (Phase F).

#### D1. Courses and learning tracker (P0)

Track what I'm studying and why.

| Field | Example |
| --- | --- |
| Title | "Google Data Analytics" |
| Provider | Coursera, Udemy, edX, university, YouTube, book, other |
| URL | course link |
| Status | Planned, In progress, Completed, Paused, Dropped |
| Start date, target date, completed date | |
| Progress % (manual, or computed from modules done) | |
| Total hours estimated and hours logged | |
| Linked skills | Python, SQL, Statistics |
| Notes | what I learned, key takeaways |
| Modules or lessons (optional checklist) | Week 1, Week 2… each tickable |

Behaviour:
- Course list with progress bars and a "next up" module.
- **Study log**: log a study session (course, minutes, note). Drives a **study streak** and weekly hours.
- **Learning goals**: for example "Finish 2 courses by 31 March", "Study 5 hours per week". Shown with progress on the dashboard.
- Optional: turn a course's modules into tasks in a chosen project so they show up on Today and the calendar.

#### D2. Certificates and qualifications (P0)

| Field | Notes |
| --- | --- |
| Title, issuing organization | "Google Data Analytics Professional Certificate", Coursera |
| Issue date, optional expiry date | Expiry reminders for certifications that lapse |
| Credential ID and verification URL | Links to the official Coursera or Credly page |
| Linked course and skills | Ties evidence to skills |
| Document upload (PDF or image) | **Later**: needs validated private storage; for now store the verification URL only |
| Visibility | Private by default; public only if I choose |

Also support non-course qualifications: degree modules, exam results, workshops, hackathons, awards.

#### D3. Skills matrix (P0)

| Concept | Detail |
| --- | --- |
| Skill | Name, category (Language, Framework, Database, Cloud, Tooling, Soft skill, Domain), current level 1–5, target level |
| Evidence | Courses, certificates and projects linked to the skill. The skill's level history is recorded so progress can be charted. |
| Skills radar or bars | Visual summary by category |
| Skill gaps | Pick a **target role** (for example "Junior Full-Stack Developer") from a small built-in checklist or my own list, and show which required skills are missing or below target. |
| Suggested next steps | Pure rules, no AI: "SQL is level 2, target 4, and no course in progress. Add a course?" |

#### D4. Learning dashboard widgets (P1)

Study hours per week, streak, courses in progress, certificates earned this year, skills improved this quarter.

**Exit gate:** I can add a Coursera course with modules, log study time, mark it complete, attach a certificate with its verification link, see the linked skills level up, and see all of it on the dashboard.

---

### Phase E — Daily productivity (P1/P2, about 1 week)

| # | Feature | Priority | Effort | Notes |
| --- | --- | --- | --- | --- |
| E1 | Email reminders for due tasks, milestones and certificate expiry (daily digest) | P1 | M | Reuse the existing mail service. Needs a scheduler; start with a simple cron-style job, move to BullMQ only if needed. |
| E2 | In-app notifications (bell icon, read/unread) | P1 | M | `ADV-02` in `requirements.md`. |
| E3 | Calendar view (month and week): tasks, milestones, course targets | P2 | M | `ADV-05`. |
| E4 | Recurring tasks (daily, weekly, custom) | P2 | M | Useful for study habits. |
| E5 | Saved filters / smart lists ("Due this week", "High priority") | P2 | S | |
| E6 | Command palette and keyboard shortcuts | P2 | M | Good UX demo. |
| E7 | Light/dark theme toggle | P2 | S | Currently dark only. |
| E8 | Accessible keyboard alternative to drag-and-drop on the board | P1 | S | Required by `requirements.md` 7.4 and a real quality signal. |

---

### Phase F — Portfolio and public presence (P1, about 1 week)

| # | Feature | Effort | Notes |
| --- | --- | --- | --- |
| F1 | **Public profile page** (`/u/<username>`): name, headline, selected skills, certificates, completed projects, learning stats. Everything opt-in, with an "unlisted" mode (link only). | M | Needs a unique `username` and a privacy settings screen. Whitelist output fields, never serialize full models. |
| F2 | **Project showcase**: mark chosen projects as public with a description, tech stack, repo and demo links, and screenshots (links only at first). | M | |
| F3 | Resume or CV export (Markdown or PDF) from skills, certificates and projects | M | P2 |
| F4 | Read-only **demo mode**: a seeded demo account anyone can try without signing up, reset nightly | M | Lets a recruiter click around safely. Must block destructive actions and emails. |

Security considerations for anything public:
- Public endpoints are unauthenticated and need **rate limiting**, response whitelisting, and no sequential IDs.
- A private item must never become public by default or by a bug. Add an e2e test per public field.

---

### Phase G — Engineering quality (P0/P1, ongoing, about 1 week in total)

> **Status (2026-12-14):** G1 README (with screenshots and a diagram), G2 seed data, G3 CI with a badge and a browser-test job, G4 Playwright journeys, G5 OpenAPI docs at `/api/docs`, G7 liveness and readiness endpoints, G9 ADRs in `docs/adr/`, and G10 axe accessibility checks are done. **Still to do:** G6 hosted demo (needs your own hosting accounts), G8 Dockerfiles for the full stack, G11 Node upgrade and moving the repo out of OneDrive (both on your machine), and structured request-ID logging from G7.

Recruiters read the repo, not just the app. These are cheap and high impact.

| # | Item | Priority | Effort |
| --- | --- | --- | --- |
| G1 | README rewrite: what it is, screenshots or GIF, architecture diagram, feature list, quick start, tech choices and why | P0 | M |
| G2 | Seed and demo data script (3–4 realistic projects, a course with modules, a certificate, 30 days of activity so charts look real) | P0 | M |
| G3 | CI (A6) plus a status badge in the README | P0 | (counted in A6) |
| G4 | Playwright e2e for the key journey: register → create project → add tasks → dashboard shows them → log study time | P1 | M |
| G5 | OpenAPI/Swagger docs for the API (`@nestjs/swagger`) | P1 | M |
| G6 | Deploy a live demo: web on Vercel, API on Render or Fly.io, Postgres on Neon or Supabase **in the same region as the API** | P1 | M |
| G7 | Structured logging with request IDs; `/health` split into liveness and readiness (database check) | P1 | S |
| G8 | Dockerfiles and a full `docker compose up` for the whole stack | P2 | M |
| G9 | Architecture decision records (short `docs/adr/` notes: why sessions with cookies, why Prisma, why Postgres) | P2 | S |
| G10 | Accessibility pass (axe checks in Playwright, keyboard-only walk-through) | P1 | S |
| G11 | Upgrade Node to 24.15 or later (project requirement), fix lint blocked by OneDrive and Windows policy by moving the repo out of OneDrive | P0 | S |

## 5. Data model additions (sketch for review)

New tables, all with `userId` ownership and `created/updated` timestamps. Names are proposals.

```
Project (extend)        startDate, targetDate, status, color, pinned
Task (extend)           startDate, completedAt, estimateMinutes
Milestone               projectId, title, dueDate, completedAt
TimeEntry               userId, taskId?, projectId, startedAt, endedAt, minutes, note
ProjectNote             projectId, taskId?, authorId, body (markdown)
ProjectLink             projectId, title, url
ShareLink               projectId, tokenHash, expiresAt, revokedAt, scope
PasswordResetToken      userId, tokenHash, expiresAt, usedAt
UserProfile             userId, username (unique), headline, timezone, isPublic, ...
Course                  userId, title, provider, url, status, startDate, targetDate, completedAt,
                        progressPercent, estimatedHours, notes
CourseModule            courseId, title, rank, completedAt
StudySession            userId, courseId?, minutes, date, note
LearningGoal            userId, type, target, period, dueDate
Certificate             userId, title, issuer, issueDate, expiryDate, credentialId, verifyUrl,
                        courseId?, visibility
Skill                   userId, name, category, level, targetLevel
SkillLevelHistory       skillId, level, recordedAt, reason
SkillLink               skillId, courseId? | certificateId? | projectId?
TargetRole              userId, name   (and TargetRoleSkill: required level per skill)
```

Rules:
- **Personal tables are user-scoped, not organization-scoped.** This is a deliberate exception to the "every tenant-owned table has `organizationId`" rule in `requirements.md` 7.1, and must be recorded there on approval. Every query filters by the authenticated `userId`.
- Each change ships as a Prisma migration. The existing tests (`vitest` unit and e2e) get new cases for each module, including **"user B cannot read user A's courses, certificates or skills"**.
- `Task.completedAt` is set when a task moves into a DONE column, which also needs a backfill for existing data.

## 6. Suggested build order

| Order | Phase | Why this order | Rough effort |
| --- | --- | --- | --- |
| 1 | A: Foundations | Nothing else works without a database, CI and a stable base | 1 week |
| 2 | B: Dashboard and My Tasks | The main request, and it makes the project useful immediately | 1–1.5 weeks |
| 3 | D: Skills and learning | The second main request; independent of B, can overlap | 1.5–2 weeks |
| 4 | C: Student project features | Builds on B (milestones, time) | 1.5–2 weeks |
| 5 | G: Quality (README, seed, Playwright, deploy) | Do the README and seed data **earlier** (during B) so screenshots stay current | 1 week |
| 6 | F: Public profile and demo mode | Needs D and C to have content to show | 1 week |
| 7 | E: Productivity extras | Lowest risk to skip or trim | 1 week |

Total is roughly **8–10 weeks of part-time work**. If time is short before graduation or job applications, the **minimum useful set** is: A, B, D1–D3, G1, G2, G3, G6. That is about 4–5 weeks and covers the dashboard, skills tracker, a polished repo and a live demo.

## 7. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Scope grows beyond what I can finish | Work phase by phase, one slice at a time, per `AGENTS.md`. Cut P2 items first. Each phase has an exit gate. |
| Dashboard is slow because of remote DB latency | Develop against local Postgres, one aggregated endpoint, parallel grouped queries, client cache. Put the deployed API and database in the same region. |
| Personal data leaks across users or becomes public by accident | User-scoped queries in one place, e2e tests for cross-user access, public output built from an explicit whitelist, private by default. |
| Supabase project lost again | Develop locally in Docker, back up the production DB, document restore steps. |
| Migrations on existing data (new required fields) | Add new columns as nullable or with defaults, backfill in the migration, test on a copy of seed data. |
| Skills "levels" feel arbitrary | Keep it simple (1–5 with notes). Evidence links matter more than the number. |
| Many half-built features look worse than few polished ones | Prefer fewer features with tests, empty states and loading states over wide but shallow coverage. |

## 8. Decisions needed from me (please review)

| # | Question | Options | Default if I don't decide |
| --- | --- | --- | --- |
| 1 | Keep the multi-tenant model hidden (section 3) or remove it? | Hide, remove | **Hide** |
| 2 | Is the public profile wanted, and how public? | None, unlisted link, fully public | **Unlisted link, opt-in** |
| 3 | Certificate files: store verification links only, or upload PDFs? | Links only, uploads | **Links only** for now |
| 4 | Should skills have a target-role gap analysis? | Yes, no | **Yes**, small built-in role list |
| 5 | Reminders by email only, or in-app too? | Email, in-app, both | **Both**, email digest first |
| 6 | Where to deploy the live demo? | Vercel + Render + Neon, other | **Vercel + Render + Neon** |
| 7 | Course provider integration (import from Coursera)? | Manual entry, import | **Manual** (no public API; scraping is fragile and against terms) |
| 8 | Do I want the supervisor share link? | Yes, no | **Yes** |
| 9 | Which phase should start first after Phase A? | B, D | **B** |

## 9. Documentation to update after approval

Per the change policy in `requirements.md` section 10, once this plan is approved and before building each phase:

- Add the new requirement IDs (dashboard, learning, certificates, skills, milestones, time tracking, share links, public profile) to `requirements.md`, classified as MVP-extension or advanced.
- Record the **personal-data scope exception** to the tenant isolation rule.
- Update `architecture.md` with the new modules and tables.
- Add one `docs/` page per module (like `kanban-board.md`), written in the same slice as the code.
- Mark in `development-plan.md` that phases 0–6 are complete and point to this plan for what comes next.
