export type MilestoneState = 'COMPLETED' | 'OVERDUE' | 'DUE_SOON' | 'UPCOMING';

export type Milestone = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string;
  completedAt: string | null;
  daysLeft: number;
  state: MilestoneState;
};

export type TimeEntry = {
  id: string;
  projectId: string;
  organizationId: string;
  project: { key: string; name: string };
  task: { id: string; number: number; title: string } | null;
  workedOn: string;
  minutes: number;
  running: boolean;
  timerStartedAt: string | null;
  note: string | null;
};

export type TimeWeek = {
  weekStart: string;
  totalMinutes: number;
  projectTotalMinutes: number;
  byDay: Array<{ date: string; minutes: number }>;
  byTask: Array<{ taskId: string | null; label: string; minutes: number }>;
  entries: TimeEntry[];
};

export type LogbookWeekSummary = {
  weekStart: string;
  weekEnd: string;
  timeMinutes: number;
  tasksCompleted: number;
  hasReflection: boolean;
};

export type LogbookWeek = {
  project: { key: string; name: string } | null;
  weekStart: string;
  weekEnd: string;
  tasksCompleted: Array<{ id: string; key: string; title: string }>;
  tasksCreated: number;
  timeMinutes: number;
  timeByDay: Array<{ date: string; minutes: number }>;
  milestones: Array<{ id: string; title: string; dueDate: string; completed: boolean }>;
  reflection: string;
  reflectionUpdatedAt: string | null;
};

export type ProjectTemplateSummary = {
  id: string;
  name: string;
  description: string;
  color: string;
  taskCount: number;
  milestoneCount: number;
  labels: string[];
};

export type LinkKind = 'PAPER' | 'REPOSITORY' | 'DOCS' | 'OTHER';

export type ProjectNote = {
  id: string; title: string; body: string;
  task: { id: string; key: string; title: string } | null;
  authorName: string; mine: boolean; createdAt: string; updatedAt: string;
};

export type ProjectLink = { id: string; title: string; url: string; kind: LinkKind; note: string | null; createdAt: string };

export type ShareLink = {
  id: string; label: string; includeLogbook: boolean; expiresAt: string; createdAt: string;
  lastViewedAt: string | null; viewCount: number; status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
};

export type PublicShare = {
  label: string; sharedBy: string; expiresAt: string;
  project: { name: string; key: string; description: string | null; color: string };
  progress: { total: number; done: number; percent: number };
  milestones: { title: string; dueDate: string; completed: boolean; daysLeft: number; state: MilestoneState }[];
  logbook: { weekStart: string; weekEnd: string; tasksCompleted: number; timeMinutes: number; reflection: string }[] | null;
};
