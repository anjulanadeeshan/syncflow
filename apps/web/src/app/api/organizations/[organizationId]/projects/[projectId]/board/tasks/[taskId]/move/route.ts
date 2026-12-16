import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { moveTaskSchema } from "@/server/modules/board/schemas";
import { board } from "@/server/services";

const params = ids("organizationId", "projectId", "taskId");

export const PATCH = route({
  params,
  body: moveTaskSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, body }) => board().moveTask(session.user.id, params.organizationId, params.projectId, params.taskId, body),
});
