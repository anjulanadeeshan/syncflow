import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { tasks } from "@/server/services";

const params = ids("organizationId", "projectId");

export const GET = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.READ),
  handler: ({ params }) => tasks().listAssignableMembers(params.organizationId, params.projectId),
});
