import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { updateLinkSchema } from "@/server/modules/project-work/schemas";
import { links } from "@/server/services";

const params = ids("organizationId", "projectId", "linkId");

export const PATCH = route({
  params,
  body: updateLinkSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ params, body }) => links().update(params.organizationId, params.projectId, params.linkId, body),
});

export const DELETE = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: async ({ params }) => {
    await links().remove(params.organizationId, params.projectId, params.linkId);
  },
});
