import "server-only";
import type { NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/http/errors";
import { safeEqual } from "@/lib/crypto/tokens";
import { COOKIE_NAMES, CSRF_HEADER } from "@/lib/auth/config";

const csrfError = () => new AppError(403, "CSRF_FAILED", "CSRF validation failed");

/**
 * Two layers on top of SameSite=Strict:
 * 1. Origin check: the request must come from APP_URL.
 * 2. Double-submit token: the X-CSRF-Token header must match the HttpOnly CSRF cookie.
 *    The client gets the value from GET /api/auth/csrf and keeps it in memory.
 */
export function assertCsrf(req: NextRequest) {
  const expectedOrigin = new URL(getEnv().APP_URL).origin;
  const origin = req.headers.get("origin");

  if (origin) {
    if (origin !== expectedOrigin) throw csrfError();
  } else if (req.headers.get("sec-fetch-site") !== "same-origin") {
    // Browsers send Origin on cross-site POSTs; a request with neither header is rejected.
    throw csrfError();
  }

  const cookieToken = req.cookies.get(COOKIE_NAMES.csrf)?.value;
  const headerToken = req.headers.get(CSRF_HEADER);
  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    throw csrfError();
  }
}
