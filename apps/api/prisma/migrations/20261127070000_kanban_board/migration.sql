-- Project-level optimistic version for workflow topology changes.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

ALTER TABLE "projects" ADD COLUMN "board_version" INTEGER NOT NULL DEFAULT 1;

-- Workflow columns already exist from the project foundation. Add their
-- status-equivalent state and per-column optimistic version.
ALTER TABLE "workflow_columns"
  ADD COLUMN "status" "task_status" NOT NULL DEFAULT 'TODO',
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

UPDATE "workflow_columns"
SET "name" = 'To Do', "status" = 'TODO'
WHERE lower("name") = 'to do';

UPDATE "workflow_columns"
SET "name" = 'In Progress', "status" = 'IN_PROGRESS'
WHERE lower("name") = 'in progress';

UPDATE "workflow_columns"
SET "status" = 'DONE'
WHERE lower("name") = 'done';

-- Make room for the fourth default column on all existing projects.
UPDATE "workflow_columns"
SET "rank" = -"rank"
WHERE "rank" >= 3000;

UPDATE "workflow_columns"
SET "rank" = -"rank" + 1000
WHERE "rank" <= -3000;

INSERT INTO "workflow_columns" (
  "id", "organization_id", "project_id", "name", "rank", "status",
  "color", "version", "created_at", "updated_at"
)
SELECT
  gen_random_uuid(), p."organization_id", p."id", 'In Review', 3000,
  'IN_PROGRESS', '#a855f7', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "projects" p
WHERE NOT EXISTS (
  SELECT 1
  FROM "workflow_columns" c
  WHERE c."project_id" = p."id"
    AND c."archived_at" IS NULL
    AND lower(c."name") = 'in review'
);

-- Archived columns must not reserve an active board position.
DROP INDEX "workflow_columns_project_id_rank_key";
CREATE INDEX "workflow_columns_project_id_rank_idx"
  ON "workflow_columns"("project_id", "rank");
CREATE UNIQUE INDEX "workflow_columns_active_project_rank_key"
  ON "workflow_columns"("project_id", "rank")
  WHERE "archived_at" IS NULL;

-- Preserve legacy status intent by selecting the first matching status column.
WITH status_columns AS (
  SELECT DISTINCT ON ("project_id", "status")
    "project_id", "status", "id"
  FROM "workflow_columns"
  WHERE "archived_at" IS NULL
  ORDER BY "project_id", "status", "rank", "id"
)
UPDATE "tasks" t
SET "workflow_column_id" = c."id"
FROM status_columns c
WHERE t."project_id" = c."project_id"
  AND t."status" = c."status"
  AND t."workflow_column_id" IS NULL;

-- Fallback for any non-standard legacy state.
WITH first_columns AS (
  SELECT DISTINCT ON ("project_id")
    "project_id", "id"
  FROM "workflow_columns"
  WHERE "archived_at" IS NULL
  ORDER BY "project_id", "rank", "id"
)
UPDATE "tasks" t
SET "workflow_column_id" = f."id"
FROM first_columns f
WHERE t."project_id" = f."project_id"
  AND t."workflow_column_id" IS NULL;

ALTER TABLE "tasks" ADD COLUMN "rank" INTEGER;

WITH ranked_tasks AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "workflow_column_id"
      ORDER BY "created_at", "number", "id"
    ) * 1000 AS "new_rank"
  FROM "tasks"
)
UPDATE "tasks" t
SET "rank" = r."new_rank"
FROM ranked_tasks r
WHERE t."id" = r."id";

ALTER TABLE "tasks"
  ALTER COLUMN "workflow_column_id" SET NOT NULL,
  ALTER COLUMN "rank" SET NOT NULL;

CREATE INDEX "tasks_project_id_workflow_column_id_archived_at_rank_idx"
  ON "tasks"("project_id", "workflow_column_id", "archived_at", "rank");
CREATE UNIQUE INDEX "tasks_active_column_rank_key"
  ON "tasks"("workflow_column_id", "rank")
  WHERE "archived_at" IS NULL;
