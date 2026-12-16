import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { createShareLinkSchema } from "@/server/modules/project-work/schemas";
import { shares } from "@/server/services";

const params = ids("organizationId", "projectId");

export const GET = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.UPDATE),
  handler: ({ params }) => shares().list(params.organizationId, params.projectId),
});

export const POST = route({
  params,
  body: createShareLinkSchema,
  authorize: inProject(PROJECT_PERMISSIONS.UPDATE),
  rateLimit: { name: "share-create", limit: 10, windowMs: 60_000 },
  handler: ({ session, params, body }) => shares().create(session.user.id, params.organizationId, params.projectId, body),
});
