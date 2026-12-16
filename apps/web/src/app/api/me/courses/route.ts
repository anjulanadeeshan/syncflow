import { route } from "@/server/route";
import { courseListQuerySchema, createCourseSchema } from "@/server/modules/learning/schemas";
import { courses } from "@/server/services";

export const GET = route({
  query: courseListQuerySchema,
  handler: ({ session, query }) => courses().list(session.user.id, query.status),
});

export const POST = route({
  body: createCourseSchema,
  handler: ({ session, body }) => courses().create(session.user.id, body),
});
