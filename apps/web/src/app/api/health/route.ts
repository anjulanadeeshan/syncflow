import { route } from "@/server/route";

/** Liveness: the process is up. Never touches the database. */
export const GET = route({
  auth: false,
  handler: () => ({ service: "syncflow-api", status: "ok", timestamp: new Date().toISOString() }),
});
