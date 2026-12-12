# Project work: templates, milestones, time and logbook

Project-scoped features for student work. They sit on top of the existing organization and project permissions, so a user who is not a project member gets 404 on every route. Base path: `/api/organizations/:organizationId/projects/:projectId`.

## Templates (C1)

`GET /api/project-templates` lists the starter templates. Passing `templateId` to `POST .../projects` creates the labels, starter tasks (in the To Do column) and milestones in the same transaction as the project. Templates live in `modules/project-work/project-templates.ts`: final-year-project, dissertation, coursework, personal-project, job-search. Milestone dates are weeks from the start date; when a target date is set they are scaled so the last milestone lands on it.

## Milestones (C2)

| Route | Permission |
|---|---|
| `GET milestones` | project read |
| `POST milestones`, `PATCH/DELETE milestones/:id` | project update (project managers) |

Each milestone returns `daysLeft` and a `state`: COMPLETED, OVERDUE, DUE_SOON (within 7 days) or UPCOMING. Dates are calendar days (`YYYY-MM-DD`) compared in the caller's time zone. `GET /api/me/dashboard` includes open milestones that are overdue or due within 60 days, across all the user's projects.

## Time tracking (C3)

Every member tracks their own time. Nobody can read or change another member's entries (404).

| Route | Notes |
|---|---|
| `GET time?week=` | the caller's entries for one week, totals by day and by task |
| `POST time` | manual entry: minutes 1-1440, optional date (not in the future), task, note |
| `POST time/timer`, `POST time/:id/stop` | start and stop a timer |
| `PATCH/DELETE time/:id` | edit or delete a stopped entry |
| `GET /api/me/timer` | the running timer, in any project |

Only one timer runs per user: starting a new one stops the previous one (inside a serializable transaction). A stopped timer logs the elapsed minutes, at least 1 and at most 720, so a forgotten timer cannot log days. A running entry is attributed to the day it started, in the user's time zone.

## Logbook (C4)

`GET logbook` lists the last N weeks (time, tasks completed, whether a reflection exists). `GET logbook/week?week=` returns one week: tasks completed and added (project-wide), the caller's own time, milestones due or completed that week, and the caller's reflection. `PUT logbook/week/:date` saves the reflection (an empty text deletes it). Weeks start on Monday. The web page copies or downloads the week as Markdown.

## Not built yet

Supervisor share link (C5), project notes (C6), links and references (C7), PDF export, and a start-timer button inside the task panel.

## Tests

`project-work.spec.ts` (weeks, milestone states, timer minutes, templates) and `test/project-work.e2e-spec.ts` (templates, milestones and dashboard, timer and manual time, privacy between members, logbook).

## Notes, links and supervisor sharing (C5–C7)

All routes are under `/api/organizations/:organizationId/projects/:projectId` and need a session unless stated.

| Route | Permission | Notes |
| --- | --- | --- |
| `GET/POST notes`, `PATCH/DELETE notes/:id` | read / manage tasks | Markdown text, optional `taskId`. Only the author edits or deletes (others get 404). Shown as plain text, never as HTML. |
| `GET/POST links`, `PATCH/DELETE links/:id` | read / manage tasks | `kind` is PAPER, REPOSITORY, DOCS or OTHER. Only `http`/`https` URLs are accepted, so `javascript:` links are rejected. |
| `GET/POST share-links`, `DELETE share-links/:id` | project update (managers) | Creating returns the raw token **once**. Creating is rate limited to 10 per minute. |
| `GET /api/share/:token` | none (token is the credential) | Anonymous read-only view. Rate limited to 30 per minute per client. |

Share-link design:
- The token is 32 random bytes (43 base64url characters). Only its SHA-256 is stored, so a database leak does not leak working links.
- A link is bound to one project, expires after 1–90 days and can be revoked. Expired, revoked, malformed and unknown tokens all return the same 404.
- The public response contains: project name, key, description and colour; the name of the person who shared it; task progress counts; milestones; and, if the link includes it, the sharer's last six logbook weeks (task count, time, reflection).
- It never contains comments, task titles, other projects, member emails or internal ids. Responses carry `Cache-Control: no-store`, `X-Robots-Tag: noindex` and `Referrer-Policy: no-referrer`.
- Web: `/organizations/:org/projects/:project/notes` and `/share` (management), `/share/:token` (public page).

Tests: `apps/api/test/project-references.e2e-spec.ts`.
