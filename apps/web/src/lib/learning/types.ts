export type CourseProvider = 'COURSERA' | 'UDEMY' | 'EDX' | 'UNIVERSITY' | 'YOUTUBE' | 'BOOK' | 'OTHER';
export type CourseStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'PAUSED' | 'DROPPED';
export type CertificateKind = 'CERTIFICATE' | 'DEGREE_MODULE' | 'EXAM' | 'WORKSHOP' | 'AWARD';
export type SkillCategory = 'LANGUAGE' | 'FRAMEWORK' | 'DATABASE' | 'CLOUD' | 'TOOLING' | 'SOFT_SKILL' | 'DOMAIN';
export type GoalType = 'WEEKLY_STUDY_HOURS' | 'COURSES_COMPLETED';
export type ExpiryStatus = 'NONE' | 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';

export const PROVIDER_LABELS: Record<CourseProvider, string> = {
  COURSERA: 'Coursera', UDEMY: 'Udemy', EDX: 'edX', UNIVERSITY: 'University', YOUTUBE: 'YouTube', BOOK: 'Book', OTHER: 'Other',
};
export const STATUS_LABELS: Record<CourseStatus, string> = {
  PLANNED: 'Planned', IN_PROGRESS: 'In progress', COMPLETED: 'Completed', PAUSED: 'Paused', DROPPED: 'Dropped',
};
export const KIND_LABELS: Record<CertificateKind, string> = {
  CERTIFICATE: 'Certificate', DEGREE_MODULE: 'Degree module', EXAM: 'Exam', WORKSHOP: 'Workshop', AWARD: 'Award',
};
export const CATEGORY_LABELS: Record<SkillCategory, string> = {
  LANGUAGE: 'Languages', FRAMEWORK: 'Frameworks', DATABASE: 'Databases', CLOUD: 'Cloud', TOOLING: 'Tooling', SOFT_SKILL: 'Soft skills', DOMAIN: 'Domain',
};

export type SkillRef = { id: string; name: string; category: SkillCategory };

export type CourseModule = { id: string; title: string; rank: number; completedAt: string | null };

export type Course = {
  id: string;
  title: string;
  provider: CourseProvider;
  url: string | null;
  status: CourseStatus;
  startDate: string | null;
  targetDate: string | null;
  completedAt: string | null;
  progressPercent: number;
  estimatedHours: number | null;
  notes: string | null;
  loggedMinutes: number;
  moduleCount: number;
  modulesDone: number;
  nextModule: { id: string; title: string } | null;
  modules: CourseModule[];
  skills: SkillRef[];
  updatedAt: string;
};

export type CourseInput = {
  title?: string;
  provider?: CourseProvider;
  url?: string | null;
  status?: CourseStatus;
  startDate?: string | null;
  targetDate?: string | null;
  estimatedHours?: number | null;
  progressPercent?: number;
  notes?: string | null;
  modules?: string[];
  skillIds?: string[];
};

export type StudySession = {
  id: string;
  minutes: number;
  studiedOn: string;
  note: string | null;
  course: { id: string; title: string } | null;
};

export type GoalProgress = { current: number; target: number; percent: number; unit: 'hours' | 'courses' };
export type Goal = { id: string; type: GoalType; target: number; dueDate: string | null; progress: GoalProgress };

export type LearningSummary = {
  today: string;
  streak: { current: number; longest: number };
  minutesLast7Days: number;
  studyByDay: Array<{ date: string; minutes: number }>;
  courseCounts: Partial<Record<CourseStatus, number>>;
  activeCourses: Array<{ id: string; title: string; provider: CourseProvider; progressPercent: number; targetDate: string | null; nextModule: string | null }>;
  certificates: {
    issuedThisYear: number;
    needingAttention: Array<{ id: string; title: string; issuer: string; expiryDate: string | null; expiryStatus: ExpiryStatus }>;
  };
  skills: { total: number; improvedLast90Days: number };
  goals: Goal[];
};

export type Certificate = {
  id: string;
  title: string;
  issuer: string;
  kind: CertificateKind;
  issueDate: string;
  expiryDate: string | null;
  expiryStatus: ExpiryStatus;
  credentialId: string | null;
  verifyUrl: string | null;
  notes: string | null;
  course: { id: string; title: string } | null;
  skills: SkillRef[];
};

export type CertificateInput = {
  title?: string;
  issuer?: string;
  kind?: CertificateKind;
  issueDate?: string;
  expiryDate?: string | null;
  credentialId?: string | null;
  verifyUrl?: string | null;
  courseId?: string | null;
  notes?: string | null;
  skillIds?: string[];
};

export type Skill = {
  id: string;
  name: string;
  category: SkillCategory;
  level: number;
  targetLevel: number | null;
  notes: string | null;
  courses: Array<{ id: string; title: string; status: CourseStatus }>;
  certificates: Array<{ id: string; title: string }>;
  evidenceCount: number;
  trend: Array<{ level: number; recordedAt: string }>;
  history?: Array<{ id: string; level: number; reason: string | null; recordedAt: string }>;
};

export type SkillSuggestion = { skillId: string; message: string };

export type GapItem = {
  skill: string;
  required: number;
  current: number | null;
  status: 'MET' | 'BELOW' | 'MISSING';
  hasActiveCourse: boolean;
  advice: string | null;
};
export type GapAnalysis = {
  role: { slug: string; name: string };
  items: GapItem[];
  metCount: number;
  total: number;
  percent: number;
};
export type TargetRoleSummary = { slug: string; name: string; requirementCount: number };
