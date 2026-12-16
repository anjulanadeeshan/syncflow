import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { getEnv } from "@/server/env";
import { ACCESS_TOKEN_AUDIENCE, ACCESS_TOKEN_ISSUER } from "./constants";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const accessKey = () => new TextEncoder().encode(getEnv().AUTH_ACCESS_SECRET);

export function signAccessToken(userId: string, sessionId: string): Promise<string> {
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(userId)
    .setIssuer(ACCESS_TOKEN_ISSUER)
    .setAudience(ACCESS_TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${getEnv().ACCESS_TOKEN_TTL_MINUTES}m`)
    .sign(accessKey());
}

export async function verifyAccessToken(token: string): Promise<{ userId: string; sessionId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, accessKey(), {
      issuer: ACCESS_TOKEN_ISSUER,
      audience: ACCESS_TOKEN_AUDIENCE,
      algorithms: ["HS256"],
    });
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") return null;
    return { userId: payload.sub, sessionId: payload.sid };
  } catch {
    return null;
  }
}

export const createRefreshToken = (sessionId: string): string =>
  `${sessionId}.${randomBytes(32).toString("base64url")}`;

export function getRefreshTokenSessionId(token: string): string | null {
  const [sessionId, secret, ...extra] = token.split(".");
  return sessionId && secret && extra.length === 0 && UUID.test(sessionId) ? sessionId : null;
}

/** Only this digest is stored, so a leaked database cannot be used to sign in. */
export const hashRefreshToken = (token: string): string =>
  createHmac("sha256", getEnv().AUTH_REFRESH_SECRET).update(token).digest("hex");

export function refreshTokenMatches(token: string, expectedHash: string): boolean {
  const presented = Buffer.from(hashRefreshToken(token), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return presented.length === expected.length && timingSafeEqual(presented, expected);
}
