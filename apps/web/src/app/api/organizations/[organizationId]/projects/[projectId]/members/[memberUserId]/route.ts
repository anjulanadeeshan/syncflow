import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { updateProjectMemberRoleSchema } from "@/server/modules/projects/schemas";
import { projects } from "@/server/services";

const params = ids("organizationId", "projectId", "memberUserId");

export const PATCH = route({
  params,
  body: updateProjectMemberRoleSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_MEMBERS),
  handler: ({ session, params, body }) => projects().updateMemberRole(session.user.id, params.organizationId, params.projectId, params.memberUserId, body),
});

export const DELETE = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_MEMBERS),
  handler: async ({ session, params }) => {
    await projects().removeMember(session.user.id, params.organizationId, params.projectId, params.memberUserId);
  },
});
