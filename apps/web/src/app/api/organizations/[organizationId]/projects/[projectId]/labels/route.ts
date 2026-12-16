import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { createLabelSchema } from "@/server/modules/tasks/schemas";
import { labels } from "@/server/services";

const params = ids("organizationId", "projectId");

export const GET = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.READ),
  handler: ({ params }) => labels().list(params.organizationId, params.projectId),
});

export const POST = route({
  params,
  body: createLabelSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_LABELS),
  handler: ({ session, params, body }) => labels().create(session.user.id, params.organizationId, params.projectId, body),
});
