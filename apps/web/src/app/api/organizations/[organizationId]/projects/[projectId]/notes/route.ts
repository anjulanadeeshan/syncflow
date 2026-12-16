import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { createNoteSchema, listNotesQuerySchema } from "@/server/modules/project-work/schemas";
import { notes } from "@/server/services";

const params = ids("organizationId", "projectId");

export const GET = route({
  params,
  query: listNotesQuerySchema,
  authorize: inProject(PROJECT_PERMISSIONS.READ),
  handler: ({ session, params, query }) => notes().list(session.user.id, params.organizationId, params.projectId, query.taskId),
});

export const POST = route({
  params,
  body: createNoteSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, body }) => notes().create(session.user.id, params.organizationId, params.projectId, body),
});
