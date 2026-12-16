import { route } from "@/server/route";
import { inOrganization } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { ORGANIZATION_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { paginationSchema } from "@/server/modules/organizations/schemas";
import { organizations } from "@/server/services";

export const GET = route({
  params: ids("organizationId"),
  query: paginationSchema,
  authorize: inOrganization(ORGANIZATION_PERMISSIONS.READ_MEMBERS),
  handler: ({ session, params, query }) => organizations().listMembers(session.user.id, params.organizationId, query),
});
