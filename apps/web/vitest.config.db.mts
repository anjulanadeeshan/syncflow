import { config as loadEnv } from "dotenv";
import { defineConfig } from "vitest/config";
import { aliases } from "./test/aliases";

loadEnv({ path: [".env.local", ".env", "../api/.env"], quiet: true });

/** Tests against the real test database. Never the development one. */
export default defineConfig({
  resolve: { alias: aliases },
  test: {
    include: ["test/**/*.db-spec.ts"],
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      DATABASE_URL:
        process.env.DATABASE_URL_TEST ??
        "postgresql://syncflow:syncflow@localhost:5432/syncflow_test?schema=public",
    },
  },
});
