import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { generateOpaqueToken } from "@/lib/crypto/tokens";
import { setCsrfCookie } from "@/lib/auth/cookies";
import { COOKIE_NAMES } from "@/lib/auth/config";

/**
 * GET /api/auth/csrf
 * Returns the CSRF token and (re)sets its HttpOnly cookie. The client keeps the
 * token in memory and sends it as X-CSRF-Token on every POST/PUT/PATCH/DELETE.
 */
export const GET = apiRoute(async (req) => {
  const token = req.cookies.get(COOKIE_NAMES.csrf)?.value ?? generateOpaqueToken();
  const res = ok({ csrfToken: token });
  setCsrfCookie(res, token);
  return res;
});
