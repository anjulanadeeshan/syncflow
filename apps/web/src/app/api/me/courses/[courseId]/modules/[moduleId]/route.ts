import { route } from "@/server/route";
import { ids } from "@/server/http/fields";
import { updateModuleSchema } from "@/server/modules/learning/schemas";
import { courses } from "@/server/services";

const params = ids("courseId", "moduleId");

export const PATCH = route({
  params,
  body: updateModuleSchema,
  handler: ({ session, params, body }) => courses().updateModule(session.user.id, params.courseId, params.moduleId, body),
});

export const DELETE = route({
  params,
  handler: ({ session, params }) => courses().removeModule(session.user.id, params.courseId, params.moduleId),
});
