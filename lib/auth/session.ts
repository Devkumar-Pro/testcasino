import "server-only";
import { getDb } from "@/lib/db";
import { generateOpaqueToken, hashToken } from "@/lib/crypto/tokens";
import { unauthorized } from "@/lib/http/errors";
import { createAccessToken } from "@/lib/auth/access-token";
import {
  REFRESH_TOKEN_TTL_SECONDS,
  SESSION_ABSOLUTE_TTL_SECONDS,
  STAFF_SESSION_ABSOLUTE_TTL_SECONDS,
} from "@/lib/auth/config";
import { isStaff, type AppRole } from "@/lib/auth/roles";

type Role = AppRole;

export type IssuedTokens = { accessToken: string; refreshToken: string };
type RequestMeta = { ip: string; userAgent: string | null };

const secondsFromNow = (s: number) => new Date(Date.now() + s * 1000);
const earliest = (a: Date, b: Date) => (a < b ? a : b);

/** Starts a new device session and issues its first access + refresh tokens. */
export async function createSession(
  user: { id: string; role: Role },
  meta: RequestMeta,
): Promise<IssuedTokens> {
  const db = getDb();
  const refreshToken = generateOpaqueToken();
  const sessionExpiresAt = secondsFromNow(
    isStaff(user.role) ? STAFF_SESSION_ABSOLUTE_TTL_SECONDS : SESSION_ABSOLUTE_TTL_SECONDS,
  );

  const session = await db.session.create({
    data: {
      userId: user.id,
      expiresAt: sessionExpiresAt,
      ip: meta.ip,
      userAgent: meta.userAgent,
      refreshTokens: {
        create: {
          tokenHash: hashToken(refreshToken),
          expiresAt: earliest(secondsFromNow(REFRESH_TOKEN_TTL_SECONDS), sessionExpiresAt),
        },
      },
    },
  });

  const accessToken = await createAccessToken({ sub: user.id, sid: session.id, role: user.role });
  return { accessToken, refreshToken };
}

/**
 * Login/register entry point. Revokes any session this browser already holds
 * (from its refresh cookie) before starting a new one, so an old or planted
 * session can't outlive a fresh sign-in (session fixation).
 */
export async function replaceSession(
  previousRefreshToken: string | undefined,
  user: { id: string; role: Role },
  meta: RequestMeta,
): Promise<IssuedTokens> {
  if (previousRefreshToken) await revokeSessionByRefreshToken(previousRefreshToken);
  return createSession(user, meta);
}

/**
 * Single-use refresh with reuse detection: presenting an already-used refresh
 * token revokes the whole session (the token was likely stolen).
 *
 * Clients must refresh one request at a time (share one in-flight refresh promise,
 * across tabs too). Two parallel refreshes with the same token count as reuse.
 */
export async function rotateRefreshToken(
  rawToken: string,
  meta: RequestMeta,
): Promise<{
  tokens: IssuedTokens;
  user: { id: string; email: string; role: Role; createdAt: Date; mustChangePassword: boolean };
}> {
  const db = getDb();
  const now = new Date();

  const record = await db.refreshToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: { session: { include: { user: true } } },
  });
  if (!record) throw unauthorized("Invalid refresh token");

  const { session } = record;

  if (record.usedAt) {
    await revokeSession(session.id);
    throw unauthorized("Session revoked");
  }
  if (
    session.revokedAt ||
    session.expiresAt <= now ||
    record.expiresAt <= now ||
    session.user.disabledAt
  ) {
    throw unauthorized("Session expired");
  }

  const newRefreshToken = generateOpaqueToken();

  const claimed = await db.$transaction(async (tx) => {
    // Conditional update so two concurrent refreshes can't both succeed.
    const { count } = await tx.refreshToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: now },
    });
    if (count === 0) return false;

    await tx.refreshToken.create({
      data: {
        sessionId: session.id,
        tokenHash: hashToken(newRefreshToken),
        expiresAt: earliest(secondsFromNow(REFRESH_TOKEN_TTL_SECONDS), session.expiresAt),
      },
    });
    await tx.session.update({
      where: { id: session.id },
      data: { lastUsedAt: now, ip: meta.ip, userAgent: meta.userAgent },
    });
    return true;
  });

  if (!claimed) {
    await revokeSession(session.id);
    throw unauthorized("Session revoked");
  }

  const { user } = session;
  const accessToken = await createAccessToken({ sub: user.id, sid: session.id, role: user.role });
  return {
    tokens: { accessToken, refreshToken: newRefreshToken },
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      mustChangePassword: user.mustChangePassword,
    },
  };
}

export async function revokeSession(sessionId: string) {
  await getDb().session.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeSessionByRefreshToken(rawToken: string) {
  const record = await getDb().refreshToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    select: { sessionId: true },
  });
  if (record) await revokeSession(record.sessionId);
}

export async function revokeAllSessions(userId: string) {
  await getDb().session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
