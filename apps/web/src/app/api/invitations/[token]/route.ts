import { route } from "@/server/route";
import { organizations } from "@/server/services";

export const GET = route({
  handler: ({ session, params }) => organizations().getInvitation(session.user, params.token),
});
