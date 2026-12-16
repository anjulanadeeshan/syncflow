export const ACCESS_COOKIE_NAME = "syncflow_access";
export const REFRESH_COOKIE_NAME = "syncflow_refresh";
export const ACCESS_TOKEN_ISSUER = "syncflow-api";
export const ACCESS_TOKEN_AUDIENCE = "syncflow-web";

/** How long a signed-in user may be served from memory before the database is asked again. */
export const SESSION_CACHE_TTL_MS = 15_000;
