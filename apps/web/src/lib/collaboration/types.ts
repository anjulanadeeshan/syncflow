import type { TaskUser } from "@/lib/tasks/types";

export type TaskComment = {
  id: string;
  organizationId: string;
  projectId: string;
  taskId: string;
  body: string | null;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  author: TaskUser;
};

export type TaskActivity = {
  id: string;
  entityType: "TASK" | "COMMENT";
  entityId: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  actor: TaskUser;
};

export type PaginatedComments = {
  comments: TaskComment[];
  total: number;
  page: number;
  limit: number;
};

export type PaginatedActivity = {
  activity: TaskActivity[];
  total: number;
  page: number;
  limit: number;
};
