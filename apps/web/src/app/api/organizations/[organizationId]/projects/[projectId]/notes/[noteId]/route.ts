import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { updateNoteSchema } from "@/server/modules/project-work/schemas";
import { notes } from "@/server/services";

const params = ids("organizationId", "projectId", "noteId");

export const PATCH = route({
  params,
  body: updateNoteSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, body }) => notes().update(session.user.id, params.organizationId, params.projectId, params.noteId, body),
});

export const DELETE = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: async ({ session, params }) => {
    await notes().remove(session.user.id, params.organizationId, params.projectId, params.noteId);
  },
});
