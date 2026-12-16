import { defineConfig } from "vitest/config";
import { aliases } from "./test/aliases";

/** Unit tests: no database needed. */
export default defineConfig({
  resolve: { alias: aliases },
  test: { include: ["src/**/*.spec.ts"] },
});
