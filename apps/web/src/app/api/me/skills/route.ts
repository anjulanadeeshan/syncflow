import { route } from "@/server/route";
import { createSkillSchema } from "@/server/modules/learning/schemas";
import { skills } from "@/server/services";

export const GET = route({
  handler: ({ session }) => skills().list(session.user.id),
});

export const POST = route({
  body: createSkillSchema,
  handler: ({ session, body }) => skills().create(session.user.id, body),
});
