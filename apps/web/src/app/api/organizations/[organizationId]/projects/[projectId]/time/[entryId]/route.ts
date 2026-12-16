import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { updateTimeEntrySchema } from "@/server/modules/project-work/schemas";
import { time } from "@/server/services";

const params = ids("organizationId", "projectId", "entryId");

export const PATCH = route({
  params,
  body: updateTimeEntrySchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, body }) => time().update(session.user.id, session.user.timezone, params.organizationId, params.projectId, params.entryId, body),
});

export const DELETE = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: async ({ session, params }) => {
    await time().remove(session.user.id, params.organizationId, params.projectId, params.entryId);
  },
});
