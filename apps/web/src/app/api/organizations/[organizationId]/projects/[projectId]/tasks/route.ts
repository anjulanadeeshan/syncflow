import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { createTaskSchema, taskPaginationSchema } from "@/server/modules/tasks/schemas";
import { tasks } from "@/server/services";

const params = ids("organizationId", "projectId");

export const GET = route({
  params,
  query: taskPaginationSchema,
  authorize: inProject(PROJECT_PERMISSIONS.READ),
  handler: ({ session, params, query }) => tasks().list(session.user.id, params.organizationId, params.projectId, query),
});

export const POST = route({
  params,
  body: createTaskSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, body }) => tasks().create(session.user.id, params.organizationId, params.projectId, body),
});
