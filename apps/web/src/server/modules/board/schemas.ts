import "server-only";
import { z } from "zod";
import { hexColor, integer, lowercased, text } from "@/server/http/fields";
import { TASK_STATUSES } from "@/server/modules/tasks/task.types";

const color = lowercased(hexColor);
const status = z.enum(TASK_STATUSES);
const version = integer(1);

export const createWorkflowColumnSchema = z.strictObject({
  name: text(1, 80),
  color: color.default("#64748b"),
  status: status.default("TODO"),
});
export const updateWorkflowColumnSchema = z.strictObject({
  version,
  name: text(1, 80).optional(),
  color: color.optional(),
  status: status.optional(),
});
export const moveTaskSchema = z.strictObject({
  targetColumnId: z.uuidv4(),
  targetIndex: integer(0, 10_000),
  taskVersion: version,
});
export const reorderWorkflowColumnsSchema = z.strictObject({
  boardVersion: version,
  columnIds: z
    .array(z.uuidv4())
    .min(1)
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length, "values must be unique"),
});
export const workflowColumnVersionSchema = z.strictObject({ version });

export type CreateWorkflowColumnDto = z.output<typeof createWorkflowColumnSchema>;
export type UpdateWorkflowColumnDto = z.output<typeof updateWorkflowColumnSchema>;
export type MoveTaskDto = z.output<typeof moveTaskSchema>;
export type ReorderWorkflowColumnsDto = z.output<typeof reorderWorkflowColumnsSchema>;
export type WorkflowColumnVersionDto = z.output<typeof workflowColumnVersionSchema>;
