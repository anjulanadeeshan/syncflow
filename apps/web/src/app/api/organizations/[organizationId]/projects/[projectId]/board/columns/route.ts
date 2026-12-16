import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { createWorkflowColumnSchema } from "@/server/modules/board/schemas";
import { board } from "@/server/services";

const params = ids("organizationId", "projectId");

export const POST = route({
  params,
  body: createWorkflowColumnSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_WORKFLOW),
  handler: ({ session, params, body }) => board().createColumn(session.user.id, params.organizationId, params.projectId, body),
});
