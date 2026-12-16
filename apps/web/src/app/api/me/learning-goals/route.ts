import { route } from "@/server/route";
import { createGoalSchema } from "@/server/modules/learning/schemas";
import { study } from "@/server/services";

export const GET = route({
  handler: ({ session }) => study().listGoals(session.user.id, session.user.timezone),
});

export const POST = route({
  body: createGoalSchema,
  handler: ({ session, body }) => study().createGoal(session.user.id, session.user.timezone, body),
});
