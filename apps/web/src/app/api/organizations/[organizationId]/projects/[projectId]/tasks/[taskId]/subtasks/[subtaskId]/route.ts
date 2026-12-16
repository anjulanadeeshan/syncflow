import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { taskVersionSchema, updateSubtaskSchema } from "@/server/modules/tasks/schemas";
import { tasks } from "@/server/services";

const params = ids("organizationId", "projectId", "taskId", "subtaskId");

export const PATCH = route({
  params,
  body: updateSubtaskSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, body }) => tasks().updateSubtask(session.user.id, params.organizationId, params.projectId, params.taskId, params.subtaskId, body),
});

export const DELETE = route({
  params,
  query: taskVersionSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, query }) => tasks().deleteSubtask(session.user.id, params.organizationId, params.projectId, params.taskId, params.subtaskId, query.version),
});
