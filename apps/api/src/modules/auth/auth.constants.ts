export const ACCESS_COOKIE_NAME = 'syncflow_access';
export const REFRESH_COOKIE_NAME = 'syncflow_refresh';
export const CSRF_COOKIE_NAME = 'syncflow_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';

export const ACCESS_TOKEN_ISSUER = 'syncflow-api';
export const ACCESS_TOKEN_AUDIENCE = 'syncflow-web';

export const PASSWORD_RESET_TTL_MINUTES = 60;

/**
 * How long an authenticated session may be served from memory before it is
 * re-checked in the database. Revocations on this instance apply immediately;
 * see SessionCache for the multi-instance caveat.
 */
export const SESSION_CACHE_TTL_MS = 15_000;
