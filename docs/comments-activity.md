# Task comments and activity

## Comment policy

- Active project members with the project comment permission can read and add task comments.
- Comment bodies are plain text, trimmed, and limited to 5,000 characters. The web client renders them as text rather than HTML.
- Authors can edit their own active comments. Authors and users with the project moderation permission can delete comments.
- Deletion is a soft delete: the body is cleared, the deleted state remains visible, and the related audit event is retained.
- Every query is constrained by organization, project, and task identifiers after current membership is revalidated.

## Activity policy

Task activity is append-only through the application API. The application exposes list operations but no update or delete endpoint for activity entries.

Activity is recorded for task creation, tracked field changes, assignment changes, priority changes, workflow moves, completion, archival, and comment creation/edit/deletion. The event is written with the business change in the same Prisma transaction, so both operations commit or neither does.

Metadata is allow-listed for each event and contains only safe structural information such as changed field names, user IDs, status/priority enum values, workflow column IDs, and positions. Passwords, sessions, tokens, raw task descriptions, and comment bodies are never copied into audit metadata.

## Endpoints

All routes are nested below:

`/api/organizations/:organizationId/projects/:projectId/tasks/:taskId`

- `GET /comments?page=1&limit=20`
- `POST /comments`
- `PATCH /comments/:commentId`
- `DELETE /comments/:commentId`
- `GET /activity?page=1&limit=20`

Pagination defaults to 20 items and is capped at 50 items per request. Notifications are intentionally outside this module.
