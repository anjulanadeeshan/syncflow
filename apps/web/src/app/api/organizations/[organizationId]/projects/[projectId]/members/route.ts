import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { addProjectMemberSchema } from "@/server/modules/projects/schemas";
import { projects } from "@/server/services";

const params = ids("organizationId", "projectId");

export const GET = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.READ),
  handler: ({ params }) => projects().listMembers(params.organizationId, params.projectId),
});

export const POST = route({
  params,
  body: addProjectMemberSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_MEMBERS),
  handler: ({ session, params, body }) => projects().addMember(session.user.id, params.organizationId, params.projectId, body),
});
