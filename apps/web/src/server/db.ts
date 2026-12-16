import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getEnv } from "./env";

function createClient(): PrismaClient {
  const env = getEnv();
  const url = new URL(env.DATABASE_URL);
  if (env.DATABASE_USE_LIBPQ_SSL_COMPAT) url.searchParams.set("uselibpqcompat", "true");

  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: url.toString(),
      // Each serverless instance has its own pool, so keep it small.
      max: 3,
      idleTimeoutMillis: 300_000,
      connectionTimeoutMillis: 10_000,
    }),
    transactionOptions: {
      maxWait: env.DATABASE_TRANSACTION_MAX_WAIT_MS,
      timeout: env.DATABASE_TRANSACTION_TIMEOUT_MS,
    },
  });
}

// Kept on globalThis so hot reload and warm instances reuse one pool.
const store = globalThis as unknown as { syncflowDb?: PrismaClient };

export function getDb(): PrismaClient {
  return (store.syncflowDb ??= createClient());
}
