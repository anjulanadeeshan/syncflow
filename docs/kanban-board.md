# SyncFlow Kanban Board

## Scope

Module 7 adds durable, project-scoped workflow columns and ordered task placement. The existing task, label, assignee, subtask, and authorization behavior remains authoritative.

## Data model

- `Project.boardVersion` detects stale workflow-topology changes.
- `WorkflowColumn.rank` is the persisted column position. Wide gaps of 1,000 leave room for future fractional insertion and are rebalanced transactionally when columns are reordered.
- `WorkflowColumn.status` maps a configurable column to the existing task status values.
- `WorkflowColumn.version` protects rename, status, color, and archive operations.
- `Task.workflowColumnId` is required and protected by a composite project/organization foreign key.
- `Task.rank` is the persisted position inside a column.
- Partial unique PostgreSQL indexes enforce unique active column and task ranks without allowing archived records to block reused positions.

New projects receive `To Do`, `In Progress`, `In Review`, and `Done`. The migration adds `In Review` to existing projects, maps legacy tasks to the first active column matching their status, assigns stable ranks, and only then makes column placement required.

## API

All routes are nested below:

```text
/api/organizations/:organizationId/projects/:projectId/board
```

| Method   | Route                          | Permission                | Purpose                                                 |
| -------- | ------------------------------ | ------------------------- | ------------------------------------------------------- |
| `GET`    | `/`                            | `project:read`            | Load ordered active columns and tasks.                  |
| `POST`   | `/columns`                     | `project:manage-workflow` | Add a column at the end.                                |
| `PATCH`  | `/columns/:columnId`           | `project:manage-workflow` | Rename or update color/status using the column version. |
| `PUT`    | `/columns/reorder`             | `project:manage-workflow` | Replace active column order using the board version.    |
| `DELETE` | `/columns/:columnId?version=N` | `project:manage-workflow` | Archive an empty column while retaining at least one.   |
| `PATCH`  | `/tasks/:taskId/move`          | `project:manage-tasks`    | Move/reorder one task with its current task version.    |

Every target column, task, and membership query includes organization and project scope. A column from another project is treated as not found.

## Concurrency strategy

Task moves and column reorder operations run at PostgreSQL `SERIALIZABLE` isolation. The client submits the loaded task, column, or board version. A stale version returns `409`; serialization or active-rank uniqueness conflicts return `409 BOARD_CONCURRENT_UPDATE`.

Reordering temporarily assigns negative ranks and then rewrites authoritative positive ranks in one transaction. This is intentionally simple and safe for MVP-sized project boards. It rewrites the affected source and target columns, so extremely large columns would benefit later from fractional rank insertion plus occasional background rebalance.

The HTTP response is authoritative. The frontend applies an optimistic move, reloads after success, and restores its prior snapshot after failure. WebSockets remain deferred.

## Accessibility

dnd-kit provides pointer and keyboard sensors. Each task card also exposes explicit up/down buttons and a move-to-column selector, so movement does not depend on drag-and-drop.
