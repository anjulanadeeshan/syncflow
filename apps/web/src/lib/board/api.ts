import { apiRequest } from "@/lib/auth/api";
import type { TaskStatus } from "@/lib/tasks/types";
import type { BoardColumn, BoardResponse, TaskPlacement } from "./types";

function boardPath(organizationId: string, projectId: string): string {
  return `/organizations/${organizationId}/projects/${projectId}/board`;
}

export function getBoard(organizationId: string, projectId: string) {
  return apiRequest<BoardResponse>(boardPath(organizationId, projectId));
}

export function moveBoardTask(
  organizationId: string,
  projectId: string,
  taskId: string,
  input: { targetColumnId: string; targetIndex: number; taskVersion: number },
) {
  return apiRequest<{
    task: BoardColumn["tasks"][number];
    placements: TaskPlacement[];
  }>(
    `${boardPath(organizationId, projectId)}/tasks/${taskId}/move`,
    { method: "PATCH", body: JSON.stringify(input) },
    true,
  );
}

export function createWorkflowColumn(
  organizationId: string,
  projectId: string,
  input: { name: string; color: string; status: TaskStatus },
) {
  return apiRequest<{ column: BoardColumn; boardVersion: number }>(
    `${boardPath(organizationId, projectId)}/columns`,
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function updateWorkflowColumn(
  organizationId: string,
  projectId: string,
  columnId: string,
  input: {
    version: number;
    name?: string;
    color?: string;
    status?: TaskStatus;
  },
) {
  return apiRequest<{ column: BoardColumn; boardVersion: number }>(
    `${boardPath(organizationId, projectId)}/columns/${columnId}`,
    { method: "PATCH", body: JSON.stringify(input) },
    true,
  );
}

export function reorderWorkflowColumns(
  organizationId: string,
  projectId: string,
  input: { boardVersion: number; columnIds: string[] },
) {
  return apiRequest<{ columns: BoardColumn[]; boardVersion: number }>(
    `${boardPath(organizationId, projectId)}/columns/reorder`,
    { method: "PUT", body: JSON.stringify(input) },
    true,
  );
}

export function archiveWorkflowColumn(
  organizationId: string,
  projectId: string,
  columnId: string,
  version: number,
) {
  return apiRequest<void>(
    `${boardPath(organizationId, projectId)}/columns/${columnId}?version=${version}`,
    { method: "DELETE" },
    true,
  );
}
