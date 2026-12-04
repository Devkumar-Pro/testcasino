import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { AppError } from "@/lib/http/errors";
import { getClientIp, getUserAgent, parseJson } from "@/lib/http/request";
import { rateLimit } from "@/lib/http/rate-limit";
import { getDb } from "@/lib/db";
import { changePasswordSchema } from "@/lib/validation/auth";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, revokeAllSessions } from "@/lib/auth/session";
import { setAuthCookies } from "@/lib/auth/cookies";
import { requireUser, toPublicUser } from "@/lib/auth/dal";
import { isStaff } from "@/lib/auth/roles";
import { STAFF_MIN_PASSWORD_LENGTH } from "@/lib/auth/config";
import { writeAudit } from "@/lib/admin/audit";

const fieldError = (path: string, message: string) =>
  new AppError(400, "VALIDATION_ERROR", "Invalid request", [{ path, message }]);

/**
 * POST /api/auth/password  { currentPassword, newPassword }
 * Allowed while a password change is pending (that's how temporary passwords get replaced).
 * Signs out every other device and starts a fresh session for this one.
 */
export const POST = apiRoute(async (req) => {
  const current = await requireUser({ allowPendingPasswordChange: true });
  await rateLimit(`password:${current.id}`, 5, 15 * 60);

  const { currentPassword, newPassword } = await parseJson(req, changePasswordSchema);
  if (isStaff(current.role) && newPassword.length < STAFF_MIN_PASSWORD_LENGTH) {
    throw fieldError(
      "newPassword",
      `Staff passwords must be at least ${STAFF_MIN_PASSWORD_LENGTH} characters`,
    );
  }

  const db = getDb();
  const record = await db.user.findUnique({
    where: { id: current.id },
    select: { passwordHash: true },
  });
  if (!record || !(await verifyPassword(record.passwordHash, currentPassword))) {
    throw fieldError("currentPassword", "Current password is incorrect");
  }

  const passwordHash = await hashPassword(newPassword);
  const ip = getClientIp(req);
  const user = await db.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: current.id },
      data: { passwordHash, mustChangePassword: false },
    });
    await writeAudit(tx, {
      action: "PASSWORD_CHANGED",
      actorId: current.id,
      targetUserId: current.id,
      ip,
    });
    return updated;
  });

  await revokeAllSessions(user.id);
  const tokens = await createSession(user, { ip, userAgent: getUserAgent(req) });

  const res = ok({ user: toPublicUser(user) });
  setAuthCookies(res, tokens);
  return res;
});
