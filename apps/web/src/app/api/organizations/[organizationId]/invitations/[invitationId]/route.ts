import { route } from "@/server/route";
import { inOrganization } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { ORGANIZATION_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { organizations } from "@/server/services";

export const DELETE = route({
  params: ids("organizationId", "invitationId"),
  authorize: inOrganization(ORGANIZATION_PERMISSIONS.CANCEL_INVITATIONS),
  handler: async ({ session, params }) => {
    await organizations().cancelInvitation(session.user.id, params.organizationId, params.invitationId);
  },
});
