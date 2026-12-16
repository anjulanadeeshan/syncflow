import { route } from "@/server/route";
import { ids } from "@/server/http/fields";
import { updateSkillSchema } from "@/server/modules/learning/schemas";
import { skills } from "@/server/services";

const params = ids("skillId");

export const GET = route({
  params,
  handler: ({ session, params }) => skills().get(session.user.id, params.skillId),
});

export const PATCH = route({
  params,
  body: updateSkillSchema,
  handler: ({ session, params, body }) => skills().update(session.user.id, params.skillId, body),
});

export const DELETE = route({
  params,
  handler: async ({ session, params }) => {
    await skills().remove(session.user.id, params.skillId);
  },
});
