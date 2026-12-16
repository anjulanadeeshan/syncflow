import { route } from "@/server/route";
import { createStudySessionSchema, studyListQuerySchema } from "@/server/modules/learning/schemas";
import { study } from "@/server/services";

export const GET = route({
  query: studyListQuerySchema,
  handler: ({ session, query }) => study().listSessions(session.user.id, query.limit),
});

export const POST = route({
  body: createStudySessionSchema,
  handler: ({ session, body }) => study().logSession(session.user.id, session.user.timezone, body),
});
