import "server-only";
import { randomUUID } from "node:crypto";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import { ApiError } from "@/server/http/errors";
import { SESSION_CACHE_TTL_MS } from "./constants";
import { hashPassword, verifyPassword } from "./password";
import { SessionCache } from "./session-cache";
import {
  createRefreshToken,
  getRefreshTokenSessionId,
  hashRefreshToken,
  refreshTokenMatches,
  signAccessToken,
  verifyAccessToken,
} from "./tokens";
import type { PublicUser, Session, SessionCredentials } from "./types";

// Compared against when the email is unknown, so both failures take the same time.
const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=65536,t=3,p=1$PKJDm0B2dr5n80EFH0XlgA$/rua341RXDf3M8EnPsiM5Ft3SOPNnjjvJ1nLsS8ncms";

const PERSONAL_WORKSPACE_NAME = "Personal";

const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  timezone: true,
  createdAt: true,
  updatedAt: true,
} as const;

// On globalThis because each route is bundled separately and they must share one cache,
// otherwise signing out in one would not reach the others.
const store = globalThis as unknown as { syncflowSessions?: SessionCache };
const sessionCache = (store.syncflowSessions ??= new SessionCache(SESSION_CACHE_TTL_MS));

export async function register(input: { email: string; name: string; password: string }): Promise<SessionCredentials> {
  const passwordHash = await hashPassword(input.password);
  const sessionId = randomUUID();
  const refreshToken = createRefreshToken(sessionId);

  try {
    const user = await getDb().$transaction(async (transaction) => {
      const created = await transaction.user.create({
        data: { email: input.email, name: input.name, passwordHash },
        select: publicUserSelect,
      });
      // Every account starts with a private workspace so the app is usable at once.
      const organization = await transaction.organization.create({
        data: { name: PERSONAL_WORKSPACE_NAME, slug: `personal-${created.id.replaceAll("-", "").slice(0, 12)}` },
      });
      await transaction.organizationMember.create({
        data: { organizationId: organization.id, userId: created.id, role: "OWNER" },
      });
      await transaction.session.create({
        data: {
          id: sessionId,
          userId: created.id,
          refreshTokenHash: hashRefreshToken(refreshToken),
          expiresAt: sessionExpiration(),
        },
      });
      return created;
    });
    return createCredentials(user, sessionId, refreshToken);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new ApiError(409, "EMAIL_ALREADY_REGISTERED", "An account with this email already exists.");
    }
    throw error;
  }
}

export async function login(input: { email: string; password: string }): Promise<SessionCredentials> {
  const user = await getDb().user.findUnique({ where: { email: input.email } });
  const valid = await verifyPassword(user?.passwordHash ?? DUMMY_PASSWORD_HASH, input.password);
  if (!user || !valid) throw new ApiError(401, "AUTH_INVALID_CREDENTIALS", "Invalid email or password.");

  const sessionId = randomUUID();
  const refreshToken = createRefreshToken(sessionId);
  await getDb().session.create({
    data: {
      id: sessionId,
      userId: user.id,
      refreshTokenHash: hashRefreshToken(refreshToken),
      expiresAt: sessionExpiration(),
    },
  });
  return createCredentials(toPublicUser(user), sessionId, refreshToken);
}

export async function refresh(refreshToken: string | undefined): Promise<SessionCredentials> {
  const sessionId = refreshToken ? getRefreshTokenSessionId(refreshToken) : null;
  if (!refreshToken || !sessionId) throw invalidSession();

  const session = await getDb().session.findUnique({
    where: { id: sessionId },
    relationLoadStrategy: "join",
    include: { user: true },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) throw invalidSession();

  // An old token was replayed, so someone else may hold it: end the whole session.
  if (!refreshTokenMatches(refreshToken, session.refreshTokenHash)) {
    await getDb().session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
    sessionCache.invalidateSession(sessionId);
    throw invalidSession();
  }

  const next = createRefreshToken(session.id);
  const updated = await getDb().session.updateMany({
    where: {
      id: session.id,
      refreshTokenHash: hashRefreshToken(refreshToken),
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: { refreshTokenHash: hashRefreshToken(next) },
  });
  if (updated.count !== 1) throw invalidSession();
  return createCredentials(toPublicUser(session.user), session.id, next);
}

export async function logout(refreshToken: string | undefined): Promise<void> {
  const sessionId = refreshToken ? getRefreshTokenSessionId(refreshToken) : null;
  if (!sessionId) return;
  sessionCache.invalidateSession(sessionId);
  await getDb().session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
  sessionCache.invalidateSession(sessionId);
}

export async function changePassword(
  { user, sessionId }: Session,
  input: { currentPassword: string; newPassword: string },
): Promise<void> {
  const stored = await getDb().user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(stored.passwordHash, input.currentPassword))) {
    throw new ApiError(400, "CURRENT_PASSWORD_INCORRECT", "The current password is incorrect.");
  }
  if (input.currentPassword === input.newPassword) {
    throw new ApiError(400, "PASSWORD_UNCHANGED", "Choose a password different from the current one.");
  }
  const passwordHash = await hashPassword(input.newPassword);
  await getDb().$transaction([
    getDb().user.update({ where: { id: user.id }, data: { passwordHash } }),
    // Sign out every other device; keep this one.
    getDb().session.updateMany({
      where: { userId: user.id, id: { not: sessionId }, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  sessionCache.invalidateUser(user.id);
}

export async function updateProfile(userId: string, input: { name?: string; timezone?: string }): Promise<PublicUser> {
  const updated = await getDb().user.update({
    where: { id: userId },
    data: { name: input.name, timezone: input.timezone },
    select: publicUserSelect,
  });
  sessionCache.invalidateUser(userId);
  return updated;
}

export async function authenticateToken(accessToken: string): Promise<Session | null> {
  const payload = await verifyAccessToken(accessToken);
  if (!payload) return null;

  const cached = sessionCache.get(payload.sessionId, payload.userId);
  if (cached) return { user: cached, sessionId: payload.sessionId };

  const session = await getDb().session.findFirst({
    where: { id: payload.sessionId, userId: payload.userId, revokedAt: null, expiresAt: { gt: new Date() } },
    relationLoadStrategy: "join",
    include: { user: true },
  });
  if (!session) return null;

  const user = toPublicUser(session.user);
  sessionCache.set(session.id, user, session.expiresAt);
  return { user, sessionId: session.id };
}

async function createCredentials(user: PublicUser, sessionId: string, refreshToken: string) {
  return { user, accessToken: await signAccessToken(user.id, sessionId), refreshToken };
}

function sessionExpiration(): Date {
  return new Date(Date.now() + getEnv().SESSION_TTL_HOURS * 60 * 60 * 1000);
}

// Lists the fields so that a new column is never exposed by accident.
function toPublicUser({ id, email, name, timezone, createdAt, updatedAt }: PublicUser): PublicUser {
  return { id, email, name, timezone, createdAt, updatedAt };
}

const invalidSession = () => new ApiError(401, "AUTH_SESSION_INVALID", "Your session is invalid or has expired.");
