import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { updateCommentSchema } from "@/server/modules/collaboration/schemas";
import { collaboration } from "@/server/services";

const params = ids("organizationId", "projectId", "taskId", "commentId");

export const PATCH = route({
  params,
  body: updateCommentSchema,
  authorize: inProject(PROJECT_PERMISSIONS.COMMENT),
  handler: ({ session, params, body }) => collaboration().updateComment(session.user.id, params.organizationId, params.projectId, params.taskId, params.commentId, body),
});

export const DELETE = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.COMMENT),
  handler: async ({ session, params }) => {
    await collaboration().deleteComment(session.user.id, params.organizationId, params.projectId, params.taskId, params.commentId);
  },
});
