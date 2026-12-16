import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { startTimerSchema } from "@/server/modules/project-work/schemas";
import { time } from "@/server/services";

const params = ids("organizationId", "projectId");

export const POST = route({
  params,
  body: startTimerSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, body }) => time().start(session.user.id, session.user.timezone, params.organizationId, params.projectId, body),
});
