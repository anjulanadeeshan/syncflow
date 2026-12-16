import { setAuthCookies } from "@/server/modules/auth/cookies";
import { registerSchema } from "@/server/modules/auth/schemas";
import { register } from "@/server/modules/auth/service";
import { route } from "@/server/route";

export const POST = route({
  auth: false,
  body: registerSchema,
  handler: async ({ body, onResponse }) => {
    const { user, accessToken, refreshToken } = await register(body);
    onResponse((response) => setAuthCookies(response, accessToken, refreshToken));
    return { user };
  },
});
