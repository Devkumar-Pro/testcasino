import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { revokeSession, revokeSessionByRefreshToken } from "@/lib/auth/session";
import { clearAuthCookies } from "@/lib/auth/cookies";
import { verifyAccessToken } from "@/lib/auth/access-token";
import { COOKIE_NAMES } from "@/lib/auth/config";

/** POST /api/auth/logout: revokes this device's session. Always clears cookies. */
export const POST = apiRoute(async (req) => {
  const refreshToken = req.cookies.get(COOKIE_NAMES.refresh)?.value;

  if (refreshToken) {
    await revokeSessionByRefreshToken(refreshToken);
  } else {
    const claims = await verifyAccessToken(req.cookies.get(COOKIE_NAMES.access)?.value);
    if (claims) await revokeSession(claims.sid);
  }

  const res = ok({ loggedOut: true });
  clearAuthCookies(res);
  return res;
});
