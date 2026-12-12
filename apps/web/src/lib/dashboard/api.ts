import { apiRequest } from '@/lib/auth/api';
import type { Dashboard, MyTasksFilters, MyTasksResponse } from './types';

export function getDashboard() {
  return apiRequest<Dashboard>('/me/dashboard');
}

export function listMyTasks(filters: MyTasksFilters = {}, page = 1, limit = 100) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (filters.projectId) params.set('projectId', filters.projectId);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.status) params.set('status', filters.status);
  if (filters.due) params.set('due', filters.due);
  if (filters.includeDone) params.set('includeDone', 'true');
  if (filters.search) params.set('search', filters.search);
  return apiRequest<MyTasksResponse>(`/me/tasks?${params.toString()}`);
}
