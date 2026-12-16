import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { createSubtaskSchema } from "@/server/modules/tasks/schemas";
import { tasks } from "@/server/services";

const params = ids("organizationId", "projectId", "taskId");

export const POST = route({
  params,
  body: createSubtaskSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, body }) => tasks().createSubtask(session.user.id, params.organizationId, params.projectId, params.taskId, body),
});
