-- Enable indexed case-insensitive substring search for task text.
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- CreateTable
CREATE TABLE "labels" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "normalized_name" VARCHAR(50) NOT NULL,
    "color" VARCHAR(7) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "labels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_labels" (
    "task_id" UUID NOT NULL,
    "label_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_labels_pkey" PRIMARY KEY ("task_id", "label_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "labels_project_id_normalized_name_key" ON "labels"("project_id", "normalized_name");
CREATE UNIQUE INDEX "labels_id_project_id_organization_id_key" ON "labels"("id", "project_id", "organization_id");
CREATE INDEX "labels_organization_id_project_id_name_idx" ON "labels"("organization_id", "project_id", "name");
CREATE INDEX "task_labels_project_id_label_id_task_id_idx" ON "task_labels"("project_id", "label_id", "task_id");
CREATE INDEX "task_labels_organization_id_project_id_idx" ON "task_labels"("organization_id", "project_id");
CREATE INDEX "tasks_project_id_archived_at_created_at_idx" ON "tasks"("project_id", "archived_at", "created_at");
CREATE INDEX "tasks_title_trgm_idx" ON "tasks" USING GIN ("title" gin_trgm_ops);
CREATE INDEX "tasks_description_trgm_idx" ON "tasks" USING GIN ("description" gin_trgm_ops);

-- AddForeignKey
ALTER TABLE "labels" ADD CONSTRAINT "labels_project_id_organization_id_fkey" FOREIGN KEY ("project_id", "organization_id") REFERENCES "projects"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "task_labels" ADD CONSTRAINT "task_labels_task_id_project_id_organization_id_fkey" FOREIGN KEY ("task_id", "project_id", "organization_id") REFERENCES "tasks"("id", "project_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "task_labels" ADD CONSTRAINT "task_labels_label_id_project_id_organization_id_fkey" FOREIGN KEY ("label_id", "project_id", "organization_id") REFERENCES "labels"("id", "project_id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;
