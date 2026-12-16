import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { updateWorkflowColumnSchema, workflowColumnVersionSchema } from "@/server/modules/board/schemas";
import { board } from "@/server/services";

const params = ids("organizationId", "projectId", "columnId");

export const PATCH = route({
  params,
  body: updateWorkflowColumnSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_WORKFLOW),
  handler: ({ session, params, body }) => board().updateColumn(session.user.id, params.organizationId, params.projectId, params.columnId, body),
});

export const DELETE = route({
  params,
  query: workflowColumnVersionSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_WORKFLOW),
  handler: async ({ session, params, query }) => {
    await board().archiveColumn(session.user.id, params.organizationId, params.projectId, params.columnId, query.version);
  },
});
