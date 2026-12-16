import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { updateProjectSchema } from "@/server/modules/projects/schemas";
import { projects } from "@/server/services";

const params = ids("organizationId", "projectId");

export const GET = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.READ),
  handler: ({ session, params }) => projects().get(session.user.id, params.organizationId, params.projectId),
});

export const PATCH = route({
  params,
  body: updateProjectSchema,
  authorize: inProject(PROJECT_PERMISSIONS.UPDATE),
  handler: ({ session, params, body }) => projects().update(session.user.id, params.organizationId, params.projectId, body),
});

export const DELETE = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.ARCHIVE),
  handler: async ({ session, params }) => {
    await projects().archive(session.user.id, params.organizationId, params.projectId);
  },
});
