import { REFRESH_COOKIE_NAME } from "@/server/modules/auth/constants";
import { setAuthCookies } from "@/server/modules/auth/cookies";
import { refresh } from "@/server/modules/auth/service";
import { route } from "@/server/route";

export const POST = route({
  auth: false,
  rateLimit: { name: "refresh", limit: 20, windowMs: 60_000 },
  status: 200,
  handler: async ({ request, onResponse }) => {
    const { user, accessToken, refreshToken } = await refresh(request.cookies.get(REFRESH_COOKIE_NAME)?.value);
    onResponse((response) => setAuthCookies(response, accessToken, refreshToken));
    return { user };
  },
});
