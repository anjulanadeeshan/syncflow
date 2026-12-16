import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { createLinkSchema } from "@/server/modules/project-work/schemas";
import { links } from "@/server/services";

const params = ids("organizationId", "projectId");

export const GET = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.READ),
  handler: ({ params }) => links().list(params.organizationId, params.projectId),
});

export const POST = route({
  params,
  body: createLinkSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, body }) => links().create(session.user.id, params.organizationId, params.projectId, body),
});
