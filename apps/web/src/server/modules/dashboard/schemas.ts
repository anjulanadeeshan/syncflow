import "server-only";
import { z } from "zod";
import { limit, page, text } from "@/server/http/fields";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/server/modules/tasks/task.types";

export const MY_TASK_DUE_FILTERS = ["overdue", "today", "week", "none"] as const;
export type MyTaskDueFilter = (typeof MY_TASK_DUE_FILTERS)[number];

export const myTasksQuerySchema = z.strictObject({
  page,
  limit: limit(50),
  projectId: z.uuidv4().optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  due: z.enum(MY_TASK_DUE_FILTERS).optional(),
  /** Completed tasks are hidden unless requested (or filtered by status DONE). */
  includeDone: z.enum(["true", "false"]).default("false"),
  search: text(1, 200).optional(),
});

export type MyTasksQueryDto = z.output<typeof myTasksQuerySchema>;
