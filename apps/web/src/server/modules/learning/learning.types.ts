import 'server-only';
export const COURSE_PROVIDERS = ['COURSERA', 'UDEMY', 'EDX', 'UNIVERSITY', 'YOUTUBE', 'BOOK', 'OTHER'] as const;
export type CourseProviderValue = (typeof COURSE_PROVIDERS)[number];

export const COURSE_STATUSES = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'PAUSED', 'DROPPED'] as const;
export type CourseStatusValue = (typeof COURSE_STATUSES)[number];

export const CERTIFICATE_KINDS = ['CERTIFICATE', 'DEGREE_MODULE', 'EXAM', 'WORKSHOP', 'AWARD'] as const;
export type CertificateKindValue = (typeof CERTIFICATE_KINDS)[number];

export const SKILL_CATEGORIES = ['LANGUAGE', 'FRAMEWORK', 'DATABASE', 'CLOUD', 'TOOLING', 'SOFT_SKILL', 'DOMAIN'] as const;
export type SkillCategoryValue = (typeof SKILL_CATEGORIES)[number];

export const GOAL_TYPES = ['WEEKLY_STUDY_HOURS', 'COURSES_COMPLETED'] as const;
export type GoalTypeValue = (typeof GOAL_TYPES)[number];

export const MAX_SKILL_LEVEL = 5;
export const MAX_MODULES_PER_COURSE = 100;
export const MAX_ITEMS_PER_USER = 500;
