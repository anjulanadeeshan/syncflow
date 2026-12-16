import "server-only";
import { z } from "zod";
import { dateOnly, integer, text, trimmed, webUrl } from "@/server/http/fields";

export const LINK_KINDS = ["PAPER", "REPOSITORY", "DOCS", "OTHER"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

const minutes = integer(1, 1_440);
const short = trimmed(z.string().max(500));
const link = trimmed(webUrl);

export const createMilestoneSchema = z.strictObject({
  title: text(2, 160),
  description: trimmed(z.string().max(5_000)).optional(),
  dueDate: dateOnly,
});
export const updateMilestoneSchema = z.strictObject({
  title: text(2, 160).optional(),
  description: trimmed(z.string().max(5_000)).nullish(),
  dueDate: dateOnly.optional(),
  completed: z.boolean().optional(),
});
export const startTimerSchema = z.strictObject({ taskId: z.uuid().optional(), note: short.optional() });
export const createTimeEntrySchema = z.strictObject({
  taskId: z.uuid().optional(),
  minutes,
  workedOn: dateOnly.optional(),
  note: short.optional(),
});
export const updateTimeEntrySchema = z.strictObject({
  minutes: minutes.optional(),
  workedOn: dateOnly.optional(),
  note: short.nullish(),
});
export const weekQuerySchema = z.strictObject({ week: dateOnly.optional() });
export const listWeeksQuerySchema = z.strictObject({ weeks: integer(1, 52).optional() });
export const saveReflectionSchema = z.strictObject({ reflection: trimmed(z.string().max(10_000)) });

export const createNoteSchema = z.strictObject({
  title: text(1, 160),
  body: z.string().max(50_000),
  taskId: z.uuid().optional(),
});
export const updateNoteSchema = z.strictObject({
  title: text(1, 160).optional(),
  body: z.string().max(50_000).optional(),
  taskId: z.uuid().nullish(),
});
export const listNotesQuerySchema = z.strictObject({ taskId: z.uuid().optional() });
export const createLinkSchema = z.strictObject({
  title: text(1, 160),
  url: link,
  kind: z.enum(LINK_KINDS),
  note: short.optional(),
});
export const updateLinkSchema = z.strictObject({
  title: text(1, 160).optional(),
  url: link.optional(),
  kind: z.enum(LINK_KINDS).optional(),
  note: short.nullish(),
});
export const createShareLinkSchema = z.strictObject({
  label: text(1, 100),
  expiresInDays: integer(1, 90),
  includeLogbook: z.boolean().optional(),
});

export type CreateMilestoneDto = z.output<typeof createMilestoneSchema>;
export type UpdateMilestoneDto = z.output<typeof updateMilestoneSchema>;
export type StartTimerDto = z.output<typeof startTimerSchema>;
export type CreateTimeEntryDto = z.output<typeof createTimeEntrySchema>;
export type UpdateTimeEntryDto = z.output<typeof updateTimeEntrySchema>;
export type WeekQueryDto = z.output<typeof weekQuerySchema>;
export type ListWeeksQueryDto = z.output<typeof listWeeksQuerySchema>;
export type SaveReflectionDto = z.output<typeof saveReflectionSchema>;
export type CreateNoteDto = z.output<typeof createNoteSchema>;
export type UpdateNoteDto = z.output<typeof updateNoteSchema>;
export type ListNotesQueryDto = z.output<typeof listNotesQuerySchema>;
export type CreateLinkDto = z.output<typeof createLinkSchema>;
export type UpdateLinkDto = z.output<typeof updateLinkSchema>;
export type CreateShareLinkDto = z.output<typeof createShareLinkSchema>;
