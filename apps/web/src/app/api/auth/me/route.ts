import { updateProfileSchema } from "@/server/modules/auth/schemas";
import { updateProfile } from "@/server/modules/auth/service";
import { route } from "@/server/route";

export const GET = route({ handler: ({ session }) => ({ user: session.user }) });

export const PATCH = route({
  body: updateProfileSchema,
  handler: async ({ session, body }) => ({ user: await updateProfile(session.user.id, body) }),
});
