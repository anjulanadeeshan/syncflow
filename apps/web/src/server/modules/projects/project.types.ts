import 'server-only';
export const PROJECT_ROLES = ['PROJECT_MANAGER', 'MEMBER'] as const;
export type ProjectRoleValue = (typeof PROJECT_ROLES)[number];

export const DEFAULT_WORKFLOW_COLUMNS = [
  { name: 'To Do', rank: 1_000, color: '#64748b', status: 'TODO' },
  { name: 'In Progress', rank: 2_000, color: '#3b82f6', status: 'IN_PROGRESS' },
  { name: 'In Review', rank: 3_000, color: '#a855f7', status: 'IN_PROGRESS' },
  { name: 'Done', rank: 4_000, color: '#22c55e', status: 'DONE' },
] as const;

export const PROJECT_STATUSES = [
  'PLANNING',
  'ACTIVE',
  'ON_HOLD',
  'COMPLETED',
] as const;
export type ProjectStatusValue = (typeof PROJECT_STATUSES)[number];
