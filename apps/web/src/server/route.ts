import "server-only";
import { getDb } from "./db";
import { createRateLimiter } from "./http/rate-limit";
import { createRoute } from "./http/route";
import { ACCESS_COOKIE_NAME } from "./modules/auth/constants";
import { authenticateToken } from "./modules/auth/service";

/** The wrapper every route handler is built with. */
export const route = createRoute({
  authenticate: async (request) => {
    const token = request.cookies.get(ACCESS_COOKIE_NAME)?.value;
    return token ? authenticateToken(token) : null;
  },
  rateLimiter: createRateLimiter(getDb),
});
