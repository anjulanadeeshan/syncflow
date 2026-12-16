import { describe, expect, it } from "vitest";
import { isDatabaseUnavailableError } from "./database-error";

describe("isDatabaseUnavailableError", () => {
  it("detects a pooler rejecting the connection (Supabase tenant not found)", () => {
    const error = Object.assign(new Error("Database error. Code: `XX000`."), {
      name: "PrismaClientKnownRequestError",
      code: "P2039",
      meta: {
        driverAdapterError: {
          name: "DriverAdapterError",
          cause: {
            originalCode: "XX000",
            kind: "postgres",
            severity: "FATAL",
            message: "(ENOTFOUND) tenant/user postgres.example not found",
          },
        },
      },
    });
    expect(isDatabaseUnavailableError(error)).toBe(true);
  });

  it("detects Prisma connection error codes", () => {
    expect(isDatabaseUnavailableError({ code: "P1001" })).toBe(true);
    expect(
      isDatabaseUnavailableError({ name: "PrismaClientInitializationError" }),
    ).toBe(true);
    expect(isDatabaseUnavailableError({ code: "ECONNREFUSED" })).toBe(true);
  });

  it("detects driver connection kinds", () => {
    expect(
      isDatabaseUnavailableError({
        meta: { driverAdapterError: { cause: { kind: "DatabaseNotReachable" } } },
      }),
    ).toBe(true);
  });

  it("ignores ordinary query and application errors", () => {
    expect(isDatabaseUnavailableError({ code: "P2002" })).toBe(false);
    expect(
      isDatabaseUnavailableError({
        meta: {
          driverAdapterError: {
            cause: { originalCode: "23505", severity: "ERROR" },
          },
        },
      }),
    ).toBe(false);
    expect(isDatabaseUnavailableError(new Error("boom"))).toBe(false);
    expect(isDatabaseUnavailableError(undefined)).toBe(false);
  });
});
