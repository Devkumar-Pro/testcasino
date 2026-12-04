import { apiRoute } from "@/lib/http/route";
import { fail, ok } from "@/lib/http/response";
import { AppError } from "@/lib/http/errors";
import { getClientIp, getUserAgent } from "@/lib/http/request";
import { rateLimit } from "@/lib/http/rate-limit";
import { rotateRefreshToken } from "@/lib/auth/session";
import { clearAuthCookies, setAuthCookies } from "@/lib/auth/cookies";
import { toPublicUser } from "@/lib/auth/dal";
import { COOKIE_NAMES } from "@/lib/auth/config";

/**
 * POST /api/auth/refresh
 * Swaps the refresh cookie for a new access + refresh pair. On any auth failure
 * the cookies are cleared so the client returns to a clean signed-out state.
 */
export const POST = apiRoute(async (req) => {
  const ip = getClientIp(req);
  await rateLimit(`refresh:ip:${ip}`, 30, 60);

  const refreshToken = req.cookies.get(COOKIE_NAMES.refresh)?.value;

  try {
    if (!refreshToken) throw new AppError(401, "UNAUTHORIZED", "No session");
    const { tokens, user } = await rotateRefreshToken(refreshToken, {
      ip,
      userAgent: getUserAgent(req),
    });
    const res = ok({ user: toPublicUser(user) });
    setAuthCookies(res, tokens);
    return res;
  } catch (err) {
    if (err instanceof AppError && err.status === 401) {
      const res = fail(401, err.code, err.message);
      clearAuthCookies(res);
      return res;
    }
    throw err;
  }
});
