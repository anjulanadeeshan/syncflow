import "server-only";
import { z } from "zod";

const DEV_DATABASE_URL = "postgresql://syncflow:syncflow@localhost:5432/syncflow?schema=public";
const DEV_SECRETS = {
  AUTH_ACCESS_SECRET: "local-development-access-secret-change-me",
  AUTH_REFRESH_SECRET: "local-development-refresh-secret-change-me",
  INVITATION_TOKEN_SECRET: "local-development-invitation-secret-change-me",
};
const SECRET_NAMES = Object.keys(DEV_SECRETS) as (keyof typeof DEV_SECRETS)[];

/** An empty value in a .env file means "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());
const positiveInteger = (fallback: number) =>
  optional(z.coerce.number().int().positive()).transform((value) => value ?? fallback);

const schema = z.object({
  NODE_ENV: optional(z.enum(["development", "test", "production"])).transform((v) => v ?? "development"),
  DATABASE_URL: optional(z.string()),
  DATABASE_USE_LIBPQ_SSL_COMPAT: optional(z.enum(["true", "false"])).transform((v) => v === "true"),
  DATABASE_TRANSACTION_MAX_WAIT_MS: positiveInteger(15_000),
  DATABASE_TRANSACTION_TIMEOUT_MS: positiveInteger(15_000),
  AUTH_ACCESS_SECRET: optional(z.string().min(32)),
  AUTH_REFRESH_SECRET: optional(z.string().min(32)),
  INVITATION_TOKEN_SECRET: optional(z.string().min(32)),
  ACCESS_TOKEN_TTL_MINUTES: positiveInteger(15),
  SESSION_TTL_HOURS: positiveInteger(168),
  INVITATION_TTL_HOURS: positiveInteger(168),
  WEB_URL: optional(z.url({ protocol: /^https?$/ })),
  COOKIE_DOMAIN: optional(z.string()),
});

/** Checks the environment. Development gets safe defaults; production gets none. */
export function parseEnv(source: Record<string, string | undefined>) {
  const result = schema.safeParse(source);
  if (!result.success) {
    // Names the variables only: values may be secrets.
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join(".")))];
    throw new Error(`Invalid environment variables: ${names.join(", ")}.`);
  }
  const env = result.data;
  const production = env.NODE_ENV === "production";

  if (production) {
    const missing = (["DATABASE_URL", "WEB_URL", ...SECRET_NAMES] as const).filter((name) => !env[name]);
    if (missing.length) throw new Error(`Required in production: ${missing.join(", ")}.`);
  }

  const secrets = {
    AUTH_ACCESS_SECRET: env.AUTH_ACCESS_SECRET ?? DEV_SECRETS.AUTH_ACCESS_SECRET,
    AUTH_REFRESH_SECRET: env.AUTH_REFRESH_SECRET ?? DEV_SECRETS.AUTH_REFRESH_SECRET,
    INVITATION_TOKEN_SECRET: env.INVITATION_TOKEN_SECRET ?? DEV_SECRETS.INVITATION_TOKEN_SECRET,
  };
  if (new Set(Object.values(secrets)).size !== SECRET_NAMES.length) {
    throw new Error("Security secrets must be different.");
  }
  if (
    production &&
    SECRET_NAMES.some((name) => secrets[name].startsWith("replace-with-") || secrets[name] === DEV_SECRETS[name])
  ) {
    throw new Error("Development or placeholder secrets cannot be used in production.");
  }

  return {
    ...env,
    ...secrets,
    DATABASE_URL: env.DATABASE_URL ?? DEV_DATABASE_URL,
    WEB_URL: (env.WEB_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  };
}

export type Env = ReturnType<typeof parseEnv>;

let cached: Env | undefined;

/** Read on first use, not at import, so `next build` needs no secrets. */
export function getEnv(): Env {
  return (cached ??= parseEnv(process.env));
}
