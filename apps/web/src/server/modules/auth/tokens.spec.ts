import { describe, expect, it } from "vitest";
import {
  createRefreshToken,
  getRefreshTokenSessionId,
  hashRefreshToken,
  refreshTokenMatches,
  signAccessToken,
  verifyAccessToken,
} from "./tokens";

const sessionId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";

describe("tokens", () => {
  it("signs and verifies scoped access tokens", async () => {
    const token = await signAccessToken("user-id", sessionId);
    await expect(verifyAccessToken(token)).resolves.toEqual({ userId: "user-id", sessionId });
    await expect(verifyAccessToken(`${token}tampered`)).resolves.toBeNull();
  });

  it("creates opaque refresh tokens that match only their own hash", () => {
    const first = createRefreshToken(sessionId);
    const second = createRefreshToken(sessionId);
    expect(first).not.toBe(second);
    expect(getRefreshTokenSessionId(first)).toBe(sessionId);
    expect(getRefreshTokenSessionId("not-a-token")).toBeNull();
    expect(refreshTokenMatches(first, hashRefreshToken(first))).toBe(true);
    expect(refreshTokenMatches(second, hashRefreshToken(first))).toBe(false);
  });
});
