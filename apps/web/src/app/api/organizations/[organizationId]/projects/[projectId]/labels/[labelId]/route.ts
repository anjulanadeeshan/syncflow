import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { updateLabelSchema } from "@/server/modules/tasks/schemas";
import { labels } from "@/server/services";

const params = ids("organizationId", "projectId", "labelId");

export const PATCH = route({
  params,
  body: updateLabelSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_LABELS),
  handler: ({ session, params, body }) => labels().update(session.user.id, params.organizationId, params.projectId, params.labelId, body),
});

export const DELETE = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_LABELS),
  handler: async ({ session, params }) => {
    await labels().delete(session.user.id, params.organizationId, params.projectId, params.labelId);
  },
});
