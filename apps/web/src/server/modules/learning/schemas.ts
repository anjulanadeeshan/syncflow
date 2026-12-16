import "server-only";
import { z } from "zod";
import { dateOnly, integer, limit, text, trimmed, webUrl } from "@/server/http/fields";
import {
  CERTIFICATE_KINDS,
  COURSE_PROVIDERS,
  COURSE_STATUSES,
  GOAL_TYPES,
  MAX_MODULES_PER_COURSE,
  MAX_SKILL_LEVEL,
  SKILL_CATEGORIES,
} from "./learning.types";

const idList = z.array(z.uuidv4()).max(50);
const notes = trimmed(z.string().max(10_000));
const credentialId = trimmed(z.string().max(200));
const level = integer(1, MAX_SKILL_LEVEL);
const skillNotes = trimmed(z.string().max(5_000));
const moduleTitle = text(1, 200);

export const createCertificateSchema = z.strictObject({
  title: text(2, 200),
  issuer: text(2, 120),
  kind: z.enum(CERTIFICATE_KINDS).default("CERTIFICATE"),
  issueDate: dateOnly,
  expiryDate: dateOnly.optional(),
  credentialId: credentialId.optional(),
  verifyUrl: webUrl.optional(),
  courseId: z.uuidv4().optional(),
  notes: notes.optional(),
  skillIds: idList.optional(),
});
export const updateCertificateSchema = z.strictObject({
  title: text(2, 200).optional(),
  issuer: text(2, 120).optional(),
  kind: z.enum(CERTIFICATE_KINDS).optional(),
  issueDate: dateOnly.optional(),
  expiryDate: dateOnly.nullish(),
  credentialId: credentialId.nullish(),
  verifyUrl: webUrl.nullish(),
  courseId: z.uuidv4().nullish(),
  notes: notes.nullish(),
  skillIds: idList.optional(),
});
export const createCourseSchema = z.strictObject({
  title: text(2, 200),
  provider: z.enum(COURSE_PROVIDERS).default("OTHER"),
  url: webUrl.optional(),
  status: z.enum(COURSE_STATUSES).default("PLANNED"),
  startDate: dateOnly.optional(),
  targetDate: dateOnly.optional(),
  estimatedHours: integer(1, 5_000).optional(),
  progressPercent: integer(0, 100).optional(),
  notes: notes.optional(),
  /** Module titles in order, e.g. "Week 1". */
  modules: z.array(moduleTitle).max(MAX_MODULES_PER_COURSE).optional(),
  skillIds: idList.optional(),
});
export const updateCourseSchema = z.strictObject({
  title: text(2, 200).optional(),
  provider: z.enum(COURSE_PROVIDERS).optional(),
  url: webUrl.nullish(),
  status: z.enum(COURSE_STATUSES).optional(),
  startDate: dateOnly.nullish(),
  targetDate: dateOnly.nullish(),
  estimatedHours: integer(1, 5_000).nullish(),
  progressPercent: integer(0, 100).optional(),
  notes: notes.nullish(),
  skillIds: idList.optional(),
});
export const courseListQuerySchema = z.strictObject({ status: z.enum(COURSE_STATUSES).optional() });
export const createModuleSchema = z.strictObject({ title: moduleTitle });
export const updateModuleSchema = z.strictObject({ title: moduleTitle.optional(), completed: z.boolean().optional() });

export const createSkillSchema = z.strictObject({
  name: text(1, 80),
  category: z.enum(SKILL_CATEGORIES),
  level,
  targetLevel: level.optional(),
  notes: skillNotes.optional(),
  courseIds: idList.optional(),
  certificateIds: idList.optional(),
});
export const updateSkillSchema = z.strictObject({
  name: text(1, 80).optional(),
  category: z.enum(SKILL_CATEGORIES).optional(),
  targetLevel: level.nullish(),
  notes: skillNotes.nullish(),
  courseIds: idList.optional(),
  certificateIds: idList.optional(),
});
export const setSkillLevelSchema = z.strictObject({ level, reason: trimmed(z.string().max(300)).optional() });
export const gapAnalysisQuerySchema = z.strictObject({ role: text(1, 80) });

export const createStudySessionSchema = z.strictObject({
  courseId: z.uuidv4().optional(),
  minutes: integer(1, 1_440),
  /** Defaults to today in the user's time zone. */
  studiedOn: dateOnly.optional(),
  note: trimmed(z.string().max(500)).optional(),
});
export const studyListQuerySchema = z.strictObject({ limit: limit(30) });
export const createGoalSchema = z.strictObject({
  type: z.enum(GOAL_TYPES),
  target: integer(1, 168),
  dueDate: dateOnly.optional(),
});

export type CreateCertificateDto = z.output<typeof createCertificateSchema>;
export type UpdateCertificateDto = z.output<typeof updateCertificateSchema>;
export type CreateCourseDto = z.output<typeof createCourseSchema>;
export type UpdateCourseDto = z.output<typeof updateCourseSchema>;
export type CourseListQueryDto = z.output<typeof courseListQuerySchema>;
export type CreateModuleDto = z.output<typeof createModuleSchema>;
export type UpdateModuleDto = z.output<typeof updateModuleSchema>;
export type CreateSkillDto = z.output<typeof createSkillSchema>;
export type UpdateSkillDto = z.output<typeof updateSkillSchema>;
export type SetSkillLevelDto = z.output<typeof setSkillLevelSchema>;
export type GapAnalysisQueryDto = z.output<typeof gapAnalysisQuerySchema>;
export type CreateStudySessionDto = z.output<typeof createStudySessionSchema>;
export type StudyListQueryDto = z.output<typeof studyListQuerySchema>;
export type CreateGoalDto = z.output<typeof createGoalSchema>;
