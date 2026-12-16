import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { time } from "@/server/services";

const params = ids("organizationId", "projectId", "entryId");

export const POST = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  status: 200,
  handler: ({ session, params }) => time().stop(session.user.id, params.organizationId, params.projectId, params.entryId),
});
