import { route } from "@/server/route";
import { study } from "@/server/services";

export const GET = route({
  handler: ({ session }) => study().summary(session.user.id, session.user.timezone),
});
