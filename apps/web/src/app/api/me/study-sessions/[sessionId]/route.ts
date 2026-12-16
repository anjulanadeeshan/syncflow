import { route } from "@/server/route";
import { ids } from "@/server/http/fields";
import { study } from "@/server/services";

const params = ids("sessionId");

export const DELETE = route({
  params,
  handler: async ({ session, params }) => {
    await study().removeSession(session.user.id, params.sessionId);
  },
});
