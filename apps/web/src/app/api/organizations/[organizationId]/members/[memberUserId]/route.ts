import { route } from "@/server/route";
import { inOrganization } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { ORGANIZATION_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { updateMemberRoleSchema } from "@/server/modules/organizations/schemas";
import { organizations } from "@/server/services";

const params = ids("organizationId", "memberUserId");

export const PATCH = route({
  params,
  body: updateMemberRoleSchema,
  authorize: inOrganization(ORGANIZATION_PERMISSIONS.ASSIGN_ROLES),
  handler: ({ session, params, body }) =>
    organizations().updateMemberRole(session.user.id, params.organizationId, params.memberUserId, body),
});

export const DELETE = route({
  params,
  authorize: inOrganization(ORGANIZATION_PERMISSIONS.REMOVE_MEMBERS),
  handler: async ({ session, params }) => {
    await organizations().removeMember(session.user.id, params.organizationId, params.memberUserId);
  },
});
