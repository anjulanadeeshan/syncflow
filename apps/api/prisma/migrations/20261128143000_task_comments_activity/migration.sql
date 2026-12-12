-- Task comments are soft deleted. Activity logs are append-only through APIs.
CREATE TABLE "comments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "project_id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "author_id" UUID NOT NULL,
  "body" TEXT NOT NULL,
  "edited_at" TIMESTAMPTZ(3),
  "deleted_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "activity_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "project_id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "actor_id" UUID NOT NULL,
  "entity_type" VARCHAR(30) NOT NULL,
  "entity_id" UUID NOT NULL,
  "action" VARCHAR(50) NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "comments_organization_id_project_id_task_id_created_at_idx"
  ON "comments"("organization_id", "project_id", "task_id", "created_at");
CREATE INDEX "comments_author_id_created_at_idx"
  ON "comments"("author_id", "created_at");
CREATE INDEX "activity_logs_organization_id_project_id_task_id_created_at_idx"
  ON "activity_logs"("organization_id", "project_id", "task_id", "created_at");
CREATE INDEX "activity_logs_actor_id_created_at_idx"
  ON "activity_logs"("actor_id", "created_at");
CREATE INDEX "activity_logs_entity_type_entity_id_created_at_idx"
  ON "activity_logs"("entity_type", "entity_id", "created_at");

ALTER TABLE "comments" ADD CONSTRAINT "comments_task_id_project_id_organization_id_fkey"
  FOREIGN KEY ("task_id", "project_id", "organization_id")
  REFERENCES "tasks"("id", "project_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "comments" ADD CONSTRAINT "comments_author_id_fkey"
  FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_task_id_project_id_organization_id_fkey"
  FOREIGN KEY ("task_id", "project_id", "organization_id")
  REFERENCES "tasks"("id", "project_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_actor_id_fkey"
  FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
