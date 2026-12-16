import { route } from "@/server/route";
import { organizations } from "@/server/services";

export const POST = route({
  status: 204,
  handler: async ({ session, params }) => {
    await organizations().rejectInvitation(session.user, params.token);
  },
});
