import { CSRF_COOKIE_NAME } from "@/server/http/csrf";
import { createCsrfToken, setCsrfCookie } from "@/server/modules/auth/cookies";
import { route } from "@/server/route";

export const GET = route({
  auth: false,
  handler: ({ request, onResponse }) => {
    const existing = request.cookies.get(CSRF_COOKIE_NAME)?.value;
    const csrfToken = existing || createCsrfToken();
    if (!existing) onResponse((response) => setCsrfCookie(response, csrfToken));
    return { csrfToken };
  },
});
