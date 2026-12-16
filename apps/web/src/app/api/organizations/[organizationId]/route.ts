import { route } from "@/server/route";
import { inOrganization } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { ORGANIZATION_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { updateOrganizationSchema } from "@/server/modules/organizations/schemas";
import { organizations } from "@/server/services";

const params = ids("organizationId");

export const GET = route({
  params,
  authorize: inOrganization(ORGANIZATION_PERMISSIONS.READ),
  handler: ({ session, params }) => organizations().getDetails(session.user.id, params.organizationId),
});

export const PATCH = route({
  params,
  body: updateOrganizationSchema,
  authorize: inOrganization(ORGANIZATION_PERMISSIONS.UPDATE_SETTINGS),
  handler: ({ session, params, body }) => organizations().update(session.user.id, params.organizationId, body),
});
