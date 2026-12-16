import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { weekQuerySchema } from "@/server/modules/project-work/schemas";
import { logbook } from "@/server/services";

const params = ids("organizationId", "projectId");

export const GET = route({
  params,
  query: weekQuerySchema,
  authorize: inProject(PROJECT_PERMISSIONS.READ),
  handler: ({ session, params, query }) => logbook().week(session.user.id, session.user.timezone, params.organizationId, params.projectId, query.week),
});
