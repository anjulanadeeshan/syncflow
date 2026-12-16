import { REFRESH_COOKIE_NAME } from "@/server/modules/auth/constants";
import { clearAllCookies } from "@/server/modules/auth/cookies";
import { logout } from "@/server/modules/auth/service";
import { route } from "@/server/route";

export const POST = route({
  auth: false,
  handler: async ({ request, onResponse }) => {
    await logout(request.cookies.get(REFRESH_COOKIE_NAME)?.value);
    onResponse(clearAllCookies);
  },
});
