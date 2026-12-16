import { route } from "@/server/route";
import { ids } from "@/server/http/fields";
import { setSkillLevelSchema } from "@/server/modules/learning/schemas";
import { skills } from "@/server/services";

const params = ids("skillId");

export const POST = route({
  params,
  body: setSkillLevelSchema,
  status: 200,
  handler: ({ session, params, body }) => skills().setLevel(session.user.id, params.skillId, body),
});
