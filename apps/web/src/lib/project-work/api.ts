import { apiRequest } from '@/lib/auth/api';
import type { LinkKind, LogbookWeek, LogbookWeekSummary, Milestone, ProjectLink, ProjectNote, ProjectTemplateSummary, PublicShare, ShareLink, TimeEntry, TimeWeek } from './types';

const base = (organizationId: string, projectId: string) => `/organizations/${organizationId}/projects/${projectId}`;
const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const listTemplates = () => apiRequest<{ templates: ProjectTemplateSummary[] }>('/project-templates');

// Milestones
export const listMilestones = (o: string, p: string) => apiRequest<{ milestones: Milestone[] }>(`${base(o, p)}/milestones`);
export const createMilestone = (o: string, p: string, input: { title: string; dueDate: string; description?: string }) =>
  apiRequest<{ milestone: Milestone }>(`${base(o, p)}/milestones`, json('POST', input), true);
export const updateMilestone = (o: string, p: string, id: string, input: { title?: string; dueDate?: string; description?: string | null; completed?: boolean }) =>
  apiRequest<{ milestone: Milestone }>(`${base(o, p)}/milestones/${id}`, json('PATCH', input), true);
export const deleteMilestone = (o: string, p: string, id: string) =>
  apiRequest<void>(`${base(o, p)}/milestones/${id}`, json('DELETE'), true);

// Time
export const getTimeWeek = (o: string, p: string, week?: string) =>
  apiRequest<TimeWeek>(`${base(o, p)}/time${week ? `?week=${week}` : ''}`);
export const getRunningTimer = () => apiRequest<{ timer: TimeEntry | null }>('/me/timer');
export const startTimer = (o: string, p: string, input: { taskId?: string; note?: string }) =>
  apiRequest<{ timer: TimeEntry }>(`${base(o, p)}/time/timer`, json('POST', input), true);
export const stopTimer = (o: string, p: string, id: string) =>
  apiRequest<{ entry: TimeEntry }>(`${base(o, p)}/time/${id}/stop`, json('POST'), true);
export const logTime = (o: string, p: string, input: { minutes: number; workedOn?: string; taskId?: string; note?: string }) =>
  apiRequest<{ entry: TimeEntry }>(`${base(o, p)}/time`, json('POST', input), true);
export const deleteTime = (o: string, p: string, id: string) =>
  apiRequest<void>(`${base(o, p)}/time/${id}`, json('DELETE'), true);

// Logbook
export const listLogbookWeeks = (o: string, p: string, weeks = 12) =>
  apiRequest<{ weeks: LogbookWeekSummary[] }>(`${base(o, p)}/logbook?weeks=${weeks}`);
export const getLogbookWeek = (o: string, p: string, week?: string) =>
  apiRequest<LogbookWeek>(`${base(o, p)}/logbook/week${week ? `?week=${week}` : ''}`);
export const saveReflection = (o: string, p: string, week: string, reflection: string) =>
  apiRequest<{ reflection: string }>(`${base(o, p)}/logbook/week/${week}`, json('PUT', { reflection }), true);

// Notes
export const listNotes = (o: string, p: string) => apiRequest<{ notes: ProjectNote[] }>(`${base(o, p)}/notes`);
export const createNote = (o: string, p: string, input: { title: string; body: string }) =>
  apiRequest<ProjectNote>(`${base(o, p)}/notes`, json('POST', input), true);
export const updateNote = (o: string, p: string, id: string, input: { title?: string; body?: string }) =>
  apiRequest<ProjectNote>(`${base(o, p)}/notes/${id}`, json('PATCH', input), true);
export const deleteNote = (o: string, p: string, id: string) => apiRequest<void>(`${base(o, p)}/notes/${id}`, json('DELETE'), true);

// Links
export const listLinks = (o: string, p: string) => apiRequest<{ links: ProjectLink[] }>(`${base(o, p)}/links`);
export const createLink = (o: string, p: string, input: { title: string; url: string; kind: LinkKind; note?: string }) =>
  apiRequest<ProjectLink>(`${base(o, p)}/links`, json('POST', input), true);
export const deleteLink = (o: string, p: string, id: string) => apiRequest<void>(`${base(o, p)}/links/${id}`, json('DELETE'), true);

// Supervisor share links
export const listShareLinks = (o: string, p: string) => apiRequest<{ links: ShareLink[] }>(`${base(o, p)}/share-links`);
export const createShareLink = (o: string, p: string, input: { label: string; expiresInDays: number; includeLogbook: boolean }) =>
  apiRequest<ShareLink & { token: string }>(`${base(o, p)}/share-links`, json('POST', input), true);
export const revokeShareLink = (o: string, p: string, id: string) => apiRequest<void>(`${base(o, p)}/share-links/${id}`, json('DELETE'), true);
export const getPublicShare = (token: string) => apiRequest<PublicShare>(`/share/${encodeURIComponent(token)}`);
