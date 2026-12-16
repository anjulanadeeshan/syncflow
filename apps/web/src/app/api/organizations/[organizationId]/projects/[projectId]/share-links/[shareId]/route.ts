import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { shares } from "@/server/services";

const params = ids("organizationId", "projectId", "shareId");

export const DELETE = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.UPDATE),
  handler: async ({ params }) => {
    await shares().revoke(params.organizationId, params.projectId, params.shareId);
  },
});
