import { route } from "@/server/route";
import { ids } from "@/server/http/fields";
import { updateCourseSchema } from "@/server/modules/learning/schemas";
import { courses } from "@/server/services";

const params = ids("courseId");

export const GET = route({
  params,
  handler: ({ session, params }) => courses().get(session.user.id, params.courseId),
});

export const PATCH = route({
  params,
  body: updateCourseSchema,
  handler: ({ session, params, body }) => courses().update(session.user.id, params.courseId, body),
});

export const DELETE = route({
  params,
  handler: async ({ session, params }) => {
    await courses().remove(session.user.id, params.courseId);
  },
});
