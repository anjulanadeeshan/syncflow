import "server-only";
import { z } from "zod";
import { hexColor, integer, isoDate, limit, lowercased, page, text, trimmed, userIdList } from "@/server/http/fields";
import { TASK_PRIORITIES, TASK_STATUSES } from "./task.types";

const priority = z.enum(TASK_PRIORITIES);
const status = z.enum(TASK_STATUSES);
const color = lowercased(hexColor);
const description = trimmed(z.string().max(20_000));
const version = integer(1);

export const createLabelSchema = z.strictObject({ name: text(1, 50), color });
export const updateLabelSchema = z.strictObject({ name: text(1, 50).optional(), color: color.optional() });
export const createSubtaskSchema = z.strictObject({ title: text(1, 200), taskVersion: version });
export const updateSubtaskSchema = z.strictObject({
  title: text(1, 200).optional(),
  isCompleted: z.boolean().optional(),
  taskVersion: version,
});
export const createTaskSchema = z.strictObject({
  title: text(1, 200),
  description: description.optional(),
  priority: priority.default("MEDIUM"),
  status: status.default("TODO"),
  workflowColumnId: z.uuidv4().optional(),
  dueDate: isoDate.nullish(),
  assigneeIds: userIdList.default([]),
  labelIds: userIdList.default([]),
});
export const updateTaskSchema = z.strictObject({
  version,
  title: text(1, 200).optional(),
  description: description.nullish(),
  priority: priority.optional(),
  status: status.optional(),
  dueDate: isoDate.nullish(),
  assigneeIds: userIdList.optional(),
  labelIds: userIdList.optional(),
});
export const taskPaginationSchema = z.strictObject({
  page,
  limit: limit(25),
  priority: priority.optional(),
  status: status.optional(),
  assigneeId: z.uuidv4().optional(),
  labelId: z.uuidv4().optional(),
  search: text(1, 200).optional(),
  includeDescription: z.enum(["true", "false"]).default("true"),
  dueFrom: isoDate.optional(),
  dueTo: isoDate.optional(),
  sortBy: z.enum(["createdAt", "updatedAt", "dueDate", "priority"]).default("updatedAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});
export const taskVersionSchema = z.strictObject({ version });

export type CreateLabelDto = z.output<typeof createLabelSchema>;
export type UpdateLabelDto = z.output<typeof updateLabelSchema>;
export type CreateSubtaskDto = z.output<typeof createSubtaskSchema>;
export type UpdateSubtaskDto = z.output<typeof updateSubtaskSchema>;
export type CreateTaskDto = z.output<typeof createTaskSchema>;
export type UpdateTaskDto = z.output<typeof updateTaskSchema>;
export type TaskPaginationDto = z.output<typeof taskPaginationSchema>;
export type TaskVersionDto = z.output<typeof taskVersionSchema>;
