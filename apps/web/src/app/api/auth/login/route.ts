import { setAuthCookies } from "@/server/modules/auth/cookies";
import { loginSchema } from "@/server/modules/auth/schemas";
import { login } from "@/server/modules/auth/service";
import { route } from "@/server/route";

export const POST = route({
  auth: false,
  rateLimit: { name: "login", limit: 5, windowMs: 60_000 },
  body: loginSchema,
  status: 200,
  handler: async ({ body, onResponse }) => {
    const { user, accessToken, refreshToken } = await login(body);
    onResponse((response) => setAuthCookies(response, accessToken, refreshToken));
    return { user };
  },
});
