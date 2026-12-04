import "server-only";
import { getDb } from "@/lib/db";

export type ActiveSession = {
  id: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: Date;
  lastUsedAt: Date;
  current: boolean;
};

/**
 * Sessions that can still be used: not revoked, within their absolute lifetime,
 * and holding an unused, unexpired refresh token.
 */
export async function listActiveSessions(
  userId: string,
  currentSessionId: string,
): Promise<ActiveSession[]> {
  const now = new Date();
  const rows = await getDb().session.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: now },
      refreshTokens: { some: { usedAt: null, expiresAt: { gt: now } } },
    },
    select: { id: true, userAgent: true, ip: true, createdAt: true, lastUsedAt: true },
    orderBy: { lastUsedAt: "desc" },
    take: 50,
  });
  return rows.map((row) => ({ ...row, current: row.id === currentSessionId }));
}

/** Revokes one of the user's own sessions. Returns false if it isn't theirs or is already gone. */
export async function revokeOwnSession(userId: string, sessionId: string): Promise<boolean> {
  const { count } = await getDb().session.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return count > 0;
}
