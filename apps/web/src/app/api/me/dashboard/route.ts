import { route } from "@/server/route";
import { dashboard } from "@/server/services";

export const GET = route({
  handler: ({ session }) => dashboard().getDashboard(session.user.id, session.user.timezone),
});
