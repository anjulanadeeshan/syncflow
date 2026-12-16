import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startAppServer, type AppServer } from "../app-server";

describe("Health endpoints", () => {
  let app: AppServer;

  beforeAll(async () => {
    app = await startAppServer();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /api/health", async () => {
    const response = await request(app.getHttpServer()).get("/api/health").expect(200);
    expect(response.body).toMatchObject({ service: "syncflow-api", status: "ok" });
    expect(response.headers["cache-control"]).toBe("no-store");
  });

  it("reports liveness and database readiness separately", async () => {
    const live = await request(app.getHttpServer()).get("/api/health/live").expect(200);
    expect(live.body.database).toBeUndefined();
    const ready = await request(app.getHttpServer()).get("/api/health/ready").expect(200);
    expect(ready.body).toMatchObject({ status: "ok", database: "up" });
  });
});
