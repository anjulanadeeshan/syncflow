import { route } from "@/server/route";
import { inOrganization } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { ORGANIZATION_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { inviteMemberSchema, paginationSchema } from "@/server/modules/organizations/schemas";
import { organizations } from "@/server/services";

const params = ids("organizationId");

export const POST = route({
  params,
  body: inviteMemberSchema,
  authorize: inOrganization(ORGANIZATION_PERMISSIONS.INVITE_MEMBERS),
  handler: ({ session, params, body }) => organizations().createInvitation(session.user, params.organizationId, body),
});

export const GET = route({
  params,
  query: paginationSchema,
  authorize: inOrganization(ORGANIZATION_PERMISSIONS.READ_INVITATIONS),
  handler: ({ session, params, query }) => organizations().listInvitations(session.user.id, params.organizationId, query),
});
