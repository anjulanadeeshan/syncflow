# Learning, skills and certificates

Personal data owned by one user, not an organization. Every query filters by the authenticated user id; another user's record returns 404. All routes need a session and, for writes, the CSRF header.

## Routes (`/api/me`)

| Area | Routes |
|---|---|
| Courses | `GET/POST courses`, `GET/PATCH/DELETE courses/:id`, `POST courses/:id/modules`, `PATCH/DELETE courses/:id/modules/:moduleId` |
| Study | `GET learning` (summary), `GET/POST study-sessions`, `DELETE study-sessions/:id`, `GET/POST learning-goals`, `PATCH/DELETE learning-goals/:id` |
| Certificates | `GET/POST certificates`, `GET/PATCH/DELETE certificates/:id` |
| Skills | `GET/POST skills`, `GET/PATCH/DELETE skills/:id`, `POST skills/:id/level`, `GET skill-roles`, `GET skills/gap-analysis?role=` |

## Rules

- **Course progress** comes from ticked modules. A manual `progressPercent` is rejected (`COURSE_PROGRESS_FROM_MODULES`) when modules exist.
- Setting a course to COMPLETED sets 100% and `completedAt`; reopening clears it.
- Ticking a module or logging study time on a PLANNED course moves it to IN_PROGRESS.
- Study dates cannot be in the future. Weekly goals reject a due date.
- Skill names are unique per user after normalisation (409 `SKILL_EXISTS`). Level changes are recorded in history; an unchanged level is a 400. A target cannot be below the current level.
- Links must be http or https. Dates are `YYYY-MM-DD`.
- **Streak:** consecutive days with study time, counted back from today (or yesterday, so an unfinished day does not break it).
- **Gap analysis** compares skills to built-in roles in `skill-roles.ts` (MET, BELOW, MISSING). Suggestions flag skills whose target is above their level with no planned or in-progress course.

## Tests

`learning.stats.spec.ts`, `skill-roles.spec.ts`, and `test/learning.e2e-spec.ts` (including cross-user isolation).
