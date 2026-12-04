import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { getDb } from "@/lib/db";
import { AppError, forbidden, unauthorized } from "@/lib/http/errors";
import { verifyAccessToken } from "@/lib/auth/access-token";
import { COOKIE_NAMES } from "@/lib/auth/config";
import { isStaff, type AppRole } from "@/lib/auth/roles";
import type { PublicUser } from "@/services/auth.service";

export type CurrentUser = {
  id: string;
  email: string;
  role: AppRole;
  createdAt: Date;
  mustChangePassword: boolean;
  sessionId: string;
};

/**
 * Data access layer: the ONLY place that decides who the caller is.
 * Decrypts the access cookie and checks the session AND the user in the DB on every
 * request, so logout, revocation, disabling and role changes take effect immediately
 * rather than when the token expires. The role always comes from the DB, never the token.
 * Deduplicated per request with React cache().
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(COOKIE_NAMES.access)?.value;
  const claims = await verifyAccessToken(token);
  if (!claims) return null;

  const session = await getDb().session.findUnique({
    where: { id: claims.sid },
    select: {
      revokedAt: true,
      expiresAt: true,
      user: {
        select: {
          id: true,
          email: true,
          role: true,
          createdAt: true,
          mustChangePassword: true,
          disabledAt: true,
        },
      },
    },
  });

  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    session.user.id !== claims.sub ||
    session.user.disabledAt
  ) {
    return null;
  }

  const { id, email, role, createdAt, mustChangePassword } = session.user;
  return { id, email, role, createdAt, mustChangePassword, sessionId: claims.sid };
});

/**
 * For public UI (root layout, landing, auth pages): a DB or config outage renders the
 * signed-out view instead of an error page. Protected pages and APIs use the strict versions.
 */
export async function getCurrentUserOrNull(): Promise<CurrentUser | null> {
  try {
    return await getCurrentUser();
  } catch (err) {
    unstable_rethrow(err);
    console.error("[auth] session lookup failed:", err instanceof Error ? err.message : err);
    return null;
  }
}

type RequireOptions = {
  /** Only for the endpoints a user with a temporary password may call (me, password, logout). */
  allowPendingPasswordChange?: boolean;
};

/** For API routes: throws 401 if not signed in, 403 if a password change is pending. */
export async function requireUser(options: RequireOptions = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  if (user.mustChangePassword && !options.allowPendingPasswordChange) {
    throw new AppError(403, "PASSWORD_CHANGE_REQUIRED", "Password change required");
  }
  return user;
}

/** For API routes: throws 401/403 unless the caller has one of `roles`. */
export async function requireRole(...roles: AppRole[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) throw forbidden();
  return user;
}

export const requireStaff = () => requireRole("ADMIN", "SUPER_ADMIN");
export const requireSuperAdmin = () => requireRole("SUPER_ADMIN");
/** For gameplay endpoints: staff accounts cannot play. */
export const requirePlayer = () => requireRole("PLAYER");

type UserFields = {
  id: string;
  email: string;
  role: AppRole;
  createdAt: Date;
  mustChangePassword: boolean;
};

/** Fields safe to return to the client. */
export function toPublicUser(user: UserFields) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    mustChangePassword: user.mustChangePassword,
  };
}

/** Same fields, serialized for Client Components / Redux (no Date objects, no session id). */
export function toClientUser(user: UserFields | null): PublicUser | null {
  if (!user) return null;
  return { ...toPublicUser(user), createdAt: user.createdAt.toISOString() };
}

export { isStaff };
