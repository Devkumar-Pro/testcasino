import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { AppError } from "@/lib/http/errors";
import { getClientIp, getUserAgent, parseJson } from "@/lib/http/request";
import { rateLimit } from "@/lib/http/rate-limit";
import { getDb } from "@/lib/db";
import { loginSchema } from "@/lib/validation/auth";
import { getDummyHash, verifyPassword } from "@/lib/auth/password";
import { replaceSession } from "@/lib/auth/session";
import { setAuthCookies } from "@/lib/auth/cookies";
import { toPublicUser } from "@/lib/auth/dal";
import { COOKIE_NAMES, LOCKOUT_SECONDS, MAX_FAILED_LOGINS } from "@/lib/auth/config";

const invalidCredentials = () =>
  new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");

/**
 * Same response for a locked account as for the per-email rate limit (which also
 * applies to unknown emails), so the response never shows whether an account exists.
 */
const tooManyAttempts = () =>
  new AppError(429, "RATE_LIMITED", "Too many failed attempts, try again later");

/** POST /api/auth/login */
export const POST = apiRoute(async (req) => {
  const ip = getClientIp(req);
  await rateLimit(`login:ip:${ip}`, 20, 15 * 60);

  const { email, password } = await parseJson(req, loginSchema);
  await rateLimit(`login:email:${email}`, 10, 15 * 60);

  const db = getDb();
  const user = await db.user.findUnique({ where: { email } });

  if (!user) {
    // Burn the same hashing time as a real check to avoid a timing oracle.
    await verifyPassword(await getDummyHash(), password);
    throw invalidCredentials();
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw tooManyAttempts();
  }

  if (!(await verifyPassword(user.passwordHash, password))) {
    const failures = user.failedLoginCount + 1;
    const lock = failures >= MAX_FAILED_LOGINS;
    await db.user.update({
      where: { id: user.id },
      data: lock
        ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCKOUT_SECONDS * 1000) }
        : { failedLoginCount: failures },
    });
    throw lock ? tooManyAttempts() : invalidCredentials();
  }

  // Checked after the password so a disabled account looks exactly like a wrong password.
  if (user.disabledAt) throw invalidCredentials();

  if (user.failedLoginCount > 0 || user.lockedUntil) {
    await db.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null },
    });
  }

  const tokens = await replaceSession(req.cookies.get(COOKIE_NAMES.refresh)?.value, user, {
    ip,
    userAgent: getUserAgent(req),
  });
  const res = ok({ user: toPublicUser(user) });
  setAuthCookies(res, tokens);
  return res;
});
