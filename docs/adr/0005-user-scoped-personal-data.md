# 0005. Personal learning data is scoped to the user, not the organization

**Status:** accepted

## Context
Courses, study sessions, certificates and skills belong to a person. Every other feature is scoped to an organization, and the rule "isolate organization data" is a project-wide requirement.

## Decision
Learning tables carry `userId` and no organization. Every query filters by the signed-in user, and another user's record is a 404. This exception is written down in `docs/requirements.md`.

## Consequences
- Personal data follows the person across workspaces and is never visible to teammates.
- Org-level authorization helpers do not apply to this module, so its tests focus on cross-user access.
