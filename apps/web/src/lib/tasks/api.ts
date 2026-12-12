import { apiRequest } from "@/lib/auth/api";
import type {
  AssignableProjectMember,
  Label,
  ProjectTaskContext,
  Task,
  TaskPriority,
  TaskStatus,
  TaskQuery,
} from "./types";

function projectPath(organizationId: string, projectId: string): string {
  return `/organizations/${organizationId}/projects/${projectId}`;
}

export function listTasks(
  organizationId: string,
  projectId: string,
  query: TaskQuery = {},
): Promise<{
  project: ProjectTaskContext;
  tasks: Task[];
  total: number;
  page: number;
  limit: number;
}> {
  const search = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "" && value !== false) {
      search.set(key, String(value));
    }
  });
  return apiRequest(
    `${projectPath(organizationId, projectId)}/tasks?${search.toString()}`,
  );
}

export function listLabels(
  organizationId: string,
  projectId: string,
): Promise<{ labels: Label[] }> {
  return apiRequest(`${projectPath(organizationId, projectId)}/labels`);
}

export function createLabel(
  organizationId: string,
  projectId: string,
  input: { name: string; color: string },
): Promise<{ label: Label }> {
  return apiRequest(
    `${projectPath(organizationId, projectId)}/labels`,
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function updateLabel(
  organizationId: string,
  projectId: string,
  labelId: string,
  input: { name?: string; color?: string },
): Promise<{ label: Label }> {
  return apiRequest(
    `${projectPath(organizationId, projectId)}/labels/${labelId}`,
    { method: "PATCH", body: JSON.stringify(input) },
    true,
  );
}

export function deleteLabel(
  organizationId: string,
  projectId: string,
  labelId: string,
): Promise<void> {
  return apiRequest(
    `${projectPath(organizationId, projectId)}/labels/${labelId}`,
    { method: "DELETE" },
    true,
  );
}

export function listAssignableMembers(
  organizationId: string,
  projectId: string,
): Promise<{ members: AssignableProjectMember[] }> {
  return apiRequest(`${projectPath(organizationId, projectId)}/task-members`);
}

export function createTask(
  organizationId: string,
  projectId: string,
  input: {
    title: string;
    description?: string;
    priority: TaskPriority;
    dueDate: string | null;
    assigneeIds: string[];
    labelIds: string[];
    workflowColumnId?: string;
  },
): Promise<{ task: Task }> {
  return apiRequest(
    `${projectPath(organizationId, projectId)}/tasks`,
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function updateTask(
  organizationId: string,
  projectId: string,
  taskId: string,
  input: {
    version: number;
    title?: string;
    description?: string | null;
    priority?: TaskPriority;
    status?: TaskStatus;
    dueDate?: string | null;
    assigneeIds?: string[];
    labelIds?: string[];
  },
): Promise<{ task: Task }> {
  return apiRequest(
    `${projectPath(organizationId, projectId)}/tasks/${taskId}`,
    { method: "PATCH", body: JSON.stringify(input) },
    true,
  );
}

export function archiveTask(
  organizationId: string,
  projectId: string,
  taskId: string,
  version: number,
): Promise<void> {
  return apiRequest(
    `${projectPath(organizationId, projectId)}/tasks/${taskId}?version=${version}`,
    { method: "DELETE" },
    true,
  );
}

export function createSubtask(
  organizationId: string,
  projectId: string,
  taskId: string,
  input: { title: string; taskVersion: number },
): Promise<{ task: Task }> {
  return apiRequest(
    `${projectPath(organizationId, projectId)}/tasks/${taskId}/subtasks`,
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function updateSubtask(
  organizationId: string,
  projectId: string,
  taskId: string,
  subtaskId: string,
  input: {
    taskVersion: number;
    title?: string;
    isCompleted?: boolean;
  },
): Promise<{ task: Task }> {
  return apiRequest(
    `${projectPath(organizationId, projectId)}/tasks/${taskId}/subtasks/${subtaskId}`,
    { method: "PATCH", body: JSON.stringify(input) },
    true,
  );
}

export function deleteSubtask(
  organizationId: string,
  projectId: string,
  taskId: string,
  subtaskId: string,
  version: number,
): Promise<{ task: Task }> {
  return apiRequest(
    `${projectPath(organizationId, projectId)}/tasks/${taskId}/subtasks/${subtaskId}?version=${version}`,
    { method: "DELETE" },
    true,
  );
}
