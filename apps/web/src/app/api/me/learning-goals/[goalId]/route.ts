import { route } from "@/server/route";
import { ids } from "@/server/http/fields";
import { study } from "@/server/services";

const params = ids("goalId");

export const DELETE = route({
  params,
  handler: async ({ session, params }) => {
    await study().removeGoal(session.user.id, params.goalId);
  },
});
