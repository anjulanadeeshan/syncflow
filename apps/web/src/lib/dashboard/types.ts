import type { TaskPriority, TaskStatus } from '@/lib/tasks/types';

export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
export type ProjectHealth = 'ON_TRACK' | 'AT_RISK' | 'BEHIND' | 'NOT_APPLICABLE';

export type DashboardTaskCard = {
  id: string;
  number: number;
  title: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  organizationId: string;
  completedAt?: string | null;
  project: { id: string; key: string; name: string; color: string };
};

export type DashboardProject = {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  key: string;
  color: string;
  status: ProjectStatus;
  pinned: boolean;
  startDate: string | null;
  targetDate: string | null;
  totalTasks: number;
  doneTasks: number;
  inProgressTasks: number;
  progressPercent: number;
  overdueTasks: number;
  nextDeadline: string | null;
  health: ProjectHealth;
};

export type DashboardActivity = {
  id: string;
  action: string;
  createdAt: string;
  metadata: Record<string, unknown>;
  actor: { id: string; name: string };
  task: {
    id: string;
    number: number;
    title: string;
    project: { id: string; key: string; color: string };
  };
};

export type DashboardMilestone = {
  id: string;
  title: string;
  dueDate: string;
  daysLeft: number;
  state: 'OVERDUE' | 'DUE_SOON' | 'UPCOMING';
  organizationId: string;
  project: { id: string; key: string; name: string; color: string };
};

export type Dashboard = {
  generatedAt: string;
  today: string;
  summary: {
    activeProjects: number;
    totalProjects: number;
    openTasks: number;
    overdueTasks: number;
    dueThisWeek: number;
    completedThisWeek: number;
    assignedToMe: number;
  };
  projects: DashboardProject[];
  attention: DashboardTaskCard[];
  upcoming: DashboardTaskCard[];
  milestones: DashboardMilestone[];
  workloadByPriority: Record<TaskPriority, number>;
  completionTrend: Array<{ date: string; count: number }>;
  recentActivity: DashboardActivity[];
};

export type MyTasksFilters = {
  projectId?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  due?: 'overdue' | 'today' | 'week' | 'none';
  includeDone?: boolean;
  search?: string;
};

export type MyTasksResponse = {
  tasks: DashboardTaskCard[];
  total: number;
  page: number;
  limit: number;
};
