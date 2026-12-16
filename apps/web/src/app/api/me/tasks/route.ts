import { route } from "@/server/route";
import { myTasksQuerySchema } from "@/server/modules/dashboard/schemas";
import { dashboard } from "@/server/services";

export const GET = route({
  query: myTasksQuerySchema,
  handler: ({ session, query }) => dashboard().listMyTasks(session.user.id, session.user.timezone, query),
});
