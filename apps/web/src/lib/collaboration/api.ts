import { apiRequest } from "@/lib/auth/api";
import type {
  PaginatedActivity,
  PaginatedComments,
  TaskComment,
} from "./types";

function taskPath(organizationId: string, projectId: string, taskId: string) {
  return `/organizations/${organizationId}/projects/${projectId}/tasks/${taskId}`;
}

export function listComments(
  organizationId: string,
  projectId: string,
  taskId: string,
  page = 1,
  limit = 10,
): Promise<PaginatedComments> {
  return apiRequest(
    `${taskPath(organizationId, projectId, taskId)}/comments?page=${page}&limit=${limit}`,
  );
}

export function createComment(
  organizationId: string,
  projectId: string,
  taskId: string,
  body: string,
): Promise<{ comment: TaskComment }> {
  return apiRequest(
    `${taskPath(organizationId, projectId, taskId)}/comments`,
    { method: "POST", body: JSON.stringify({ body }) },
    true,
  );
}

export function updateComment(
  organizationId: string,
  projectId: string,
  taskId: string,
  commentId: string,
  body: string,
): Promise<{ comment: TaskComment }> {
  return apiRequest(
    `${taskPath(organizationId, projectId, taskId)}/comments/${commentId}`,
    { method: "PATCH", body: JSON.stringify({ body }) },
    true,
  );
}

export function deleteComment(
  organizationId: string,
  projectId: string,
  taskId: string,
  commentId: string,
): Promise<void> {
  return apiRequest(
    `${taskPath(organizationId, projectId, taskId)}/comments/${commentId}`,
    { method: "DELETE" },
    true,
  );
}

export function listActivity(
  organizationId: string,
  projectId: string,
  taskId: string,
  page = 1,
  limit = 10,
): Promise<PaginatedActivity> {
  return apiRequest(
    `${taskPath(organizationId, projectId, taskId)}/activity?page=${page}&limit=${limit}`,
  );
}
