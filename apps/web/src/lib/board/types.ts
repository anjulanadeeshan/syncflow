import type { ProjectRole, Task, TaskStatus } from "@/lib/tasks/types";

export type BoardProject = {
  id: string;
  organizationId: string;
  name: string;
  key: string;
  archivedAt: string | null;
  boardVersion: number;
  role: ProjectRole;
};

export type BoardColumn = {
  id: string;
  organizationId: string;
  projectId: string;
  name: string;
  rank: number;
  status: TaskStatus;
  color: string | null;
  version: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  tasks: Task[];
};

export type BoardResponse = {
  project: BoardProject;
  columns: BoardColumn[];
};

export type TaskPlacement = {
  id: string;
  workflowColumnId: string;
  rank: number;
  status: TaskStatus;
  version: number;
};
