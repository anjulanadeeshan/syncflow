-- CreateEnum
CREATE TYPE "project_status" AS ENUM ('PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED');

-- AlterTable
ALTER TABLE "projects"
  ADD COLUMN "status" "project_status" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "color" VARCHAR(7) NOT NULL DEFAULT '#6366f1',
  ADD COLUMN "pinned" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "start_date" TIMESTAMPTZ(3),
  ADD COLUMN "target_date" TIMESTAMPTZ(3);

ALTER TABLE "tasks"
  ADD COLUMN "start_date" TIMESTAMPTZ(3),
  ADD COLUMN "completed_at" TIMESTAMPTZ(3),
  ADD COLUMN "estimate_minutes" INTEGER;

-- Backfill: tasks already done get their last update as completion time.
UPDATE "tasks" SET "completed_at" = "updated_at" WHERE "status" = 'DONE';

-- CreateIndex
CREATE INDEX "tasks_project_id_completed_at_idx" ON "tasks"("project_id", "completed_at");
