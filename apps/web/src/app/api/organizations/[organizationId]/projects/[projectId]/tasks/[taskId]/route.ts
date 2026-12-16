import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { taskVersionSchema, updateTaskSchema } from "@/server/modules/tasks/schemas";
import { tasks } from "@/server/services";

const params = ids("organizationId", "projectId", "taskId");

export const GET = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.READ),
  handler: ({ params }) => tasks().get(params.organizationId, params.projectId, params.taskId),
});

export const PATCH = route({
  params,
  body: updateTaskSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, body }) => tasks().update(session.user.id, params.organizationId, params.projectId, params.taskId, body),
});

export const DELETE = route({
  params,
  query: taskVersionSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: async ({ session, params, query }) => {
    await tasks().archive(session.user.id, params.organizationId, params.projectId, params.taskId, query.version);
  },
});
