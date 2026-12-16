import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { commentPaginationSchema, createCommentSchema } from "@/server/modules/collaboration/schemas";
import { collaboration } from "@/server/services";

const params = ids("organizationId", "projectId", "taskId");

export const GET = route({
  params,
  query: commentPaginationSchema,
  authorize: inProject(PROJECT_PERMISSIONS.READ),
  handler: ({ session, params, query }) => collaboration().listComments(session.user.id, params.organizationId, params.projectId, params.taskId, query),
});

export const POST = route({
  params,
  body: createCommentSchema,
  authorize: inProject(PROJECT_PERMISSIONS.COMMENT),
  handler: ({ session, params, body }) => collaboration().createComment(session.user.id, params.organizationId, params.projectId, params.taskId, body),
});
