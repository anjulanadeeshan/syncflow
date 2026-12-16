import { getDb } from "@/server/db";
import { ApiError } from "@/server/http/errors";
import { route } from "@/server/route";

const TIMEOUT_MS = 2_000;

/** Readiness: the database answers within a short deadline. Use this for deploy checks. */
export const GET = route({
  auth: false,
  handler: async () => {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        getDb().$queryRaw`SELECT 1`,
        new Promise((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
        }),
      ]);
    } catch {
      throw new ApiError(503, "NOT_READY", "The database is not reachable.");
    } finally {
      clearTimeout(timer);
    }
    return { service: "syncflow-api", status: "ok", timestamp: new Date().toISOString(), database: "up" };
  },
});
