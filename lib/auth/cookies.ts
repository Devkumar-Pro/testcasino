import "server-only";
import type { NextResponse } from "next/server";
import { isProduction } from "@/lib/env";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  COOKIE_NAMES,
  REFRESH_COOKIE_PATH,
  REFRESH_TOKEN_TTL_SECONDS,
  SESSION_ABSOLUTE_TTL_SECONDS,
} from "@/lib/auth/config";

/** Single source of truth for auth cookie flags. */
const base = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "strict",
} as const;

export function setAuthCookies(
  res: NextResponse,
  { accessToken, refreshToken }: { accessToken: string; refreshToken: string },
) {
  res.cookies.set(COOKIE_NAMES.access, accessToken, {
    ...base,
    path: "/",
    maxAge: ACCESS_TOKEN_TTL_SECONDS,
  });
  res.cookies.set(COOKIE_NAMES.refresh, refreshToken, {
    ...base,
    path: REFRESH_COOKIE_PATH,
    maxAge: REFRESH_TOKEN_TTL_SECONDS,
  });
}

export function clearAuthCookies(res: NextResponse) {
  res.cookies.set(COOKIE_NAMES.access, "", { ...base, path: "/", maxAge: 0 });
  res.cookies.set(COOKIE_NAMES.refresh, "", { ...base, path: REFRESH_COOKIE_PATH, maxAge: 0 });
}

export function setCsrfCookie(res: NextResponse, token: string) {
  res.cookies.set(COOKIE_NAMES.csrf, token, {
    ...base,
    path: "/",
    maxAge: SESSION_ABSOLUTE_TTL_SECONDS,
  });
}
