import { route } from "@/server/route";
import { ids } from "@/server/http/fields";
import { createModuleSchema } from "@/server/modules/learning/schemas";
import { courses } from "@/server/services";

const params = ids("courseId");

export const POST = route({
  params,
  body: createModuleSchema,
  handler: ({ session, params, body }) => courses().addModule(session.user.id, params.courseId, body),
});
