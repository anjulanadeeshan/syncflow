import { apiRequest } from '@/lib/auth/api';
import type {
  Certificate, CertificateInput, Course, CourseInput, CourseStatus, GapAnalysis, Goal, GoalType,
  LearningSummary, Skill, SkillCategory, SkillSuggestion, StudySession, TargetRoleSummary,
} from './types';

const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

// Courses
export const listCourses = (status?: CourseStatus) =>
  apiRequest<{ courses: Course[] }>(`/me/courses${status ? `?status=${status}` : ''}`);
export const getCourse = (id: string) => apiRequest<{ course: Course }>(`/me/courses/${id}`);
export const createCourse = (input: CourseInput) => apiRequest<{ course: Course }>('/me/courses', json('POST', input), true);
export const updateCourse = (id: string, input: CourseInput) => apiRequest<{ course: Course }>(`/me/courses/${id}`, json('PATCH', input), true);
export const deleteCourse = (id: string) => apiRequest<void>(`/me/courses/${id}`, json('DELETE'), true);
export const addModule = (courseId: string, title: string) =>
  apiRequest<{ course: Course }>(`/me/courses/${courseId}/modules`, json('POST', { title }), true);
export const setModuleCompleted = (courseId: string, moduleId: string, completed: boolean) =>
  apiRequest<{ course: Course }>(`/me/courses/${courseId}/modules/${moduleId}`, json('PATCH', { completed }), true);
export const deleteModule = (courseId: string, moduleId: string) =>
  apiRequest<{ course: Course }>(`/me/courses/${courseId}/modules/${moduleId}`, json('DELETE'), true);

// Study log, goals, summary
export const getLearningSummary = () => apiRequest<LearningSummary>('/me/learning');
export const listStudySessions = (limit = 15) => apiRequest<{ sessions: StudySession[] }>(`/me/study-sessions?limit=${limit}`);
export const logStudySession = (input: { courseId?: string; minutes: number; studiedOn?: string; note?: string }) =>
  apiRequest<{ session: StudySession }>('/me/study-sessions', json('POST', input), true);
export const deleteStudySession = (id: string) => apiRequest<void>(`/me/study-sessions/${id}`, json('DELETE'), true);
export const createGoal = (input: { type: GoalType; target: number; dueDate?: string }) =>
  apiRequest<{ goals: Goal[] }>('/me/learning-goals', json('POST', input), true);
export const deleteGoal = (id: string) => apiRequest<void>(`/me/learning-goals/${id}`, json('DELETE'), true);

// Certificates
export const listCertificates = () => apiRequest<{ certificates: Certificate[] }>('/me/certificates');
export const createCertificate = (input: CertificateInput) => apiRequest<{ certificate: Certificate }>('/me/certificates', json('POST', input), true);
export const updateCertificate = (id: string, input: CertificateInput) =>
  apiRequest<{ certificate: Certificate }>(`/me/certificates/${id}`, json('PATCH', input), true);
export const deleteCertificate = (id: string) => apiRequest<void>(`/me/certificates/${id}`, json('DELETE'), true);

// Skills
export const listSkills = () => apiRequest<{ skills: Skill[]; suggestions: SkillSuggestion[] }>('/me/skills');
export const getSkill = (id: string) => apiRequest<{ skill: Skill }>(`/me/skills/${id}`);
export const createSkill = (input: { name: string; category: SkillCategory; level: number; targetLevel?: number; notes?: string }) =>
  apiRequest<{ skill: Skill }>('/me/skills', json('POST', input), true);
export const updateSkill = (id: string, input: { name?: string; category?: SkillCategory; targetLevel?: number | null; notes?: string | null; courseIds?: string[]; certificateIds?: string[] }) =>
  apiRequest<{ skill: Skill }>(`/me/skills/${id}`, json('PATCH', input), true);
export const setSkillLevel = (id: string, level: number, reason?: string) =>
  apiRequest<{ skill: Skill }>(`/me/skills/${id}/level`, json('POST', { level, reason }), true);
export const deleteSkill = (id: string) => apiRequest<void>(`/me/skills/${id}`, json('DELETE'), true);
export const listRoles = () => apiRequest<{ roles: TargetRoleSummary[] }>('/me/skill-roles');
export const getGapAnalysis = (role: string) => apiRequest<GapAnalysis>(`/me/skills/gap-analysis?role=${encodeURIComponent(role)}`);
