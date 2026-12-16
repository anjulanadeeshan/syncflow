import { changePasswordSchema } from "@/server/modules/auth/schemas";
import { changePassword } from "@/server/modules/auth/service";
import { route } from "@/server/route";

export const POST = route({
  rateLimit: { name: "change-password", limit: 5, windowMs: 60_000 },
  body: changePasswordSchema,
  handler: ({ session, body }) => changePassword(session, body),
});
