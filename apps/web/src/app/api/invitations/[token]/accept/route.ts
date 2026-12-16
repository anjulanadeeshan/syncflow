import { route } from "@/server/route";
import { organizations } from "@/server/services";

export const POST = route({
  handler: ({ session, params }) => organizations().acceptInvitation(session.user, params.token),
});
