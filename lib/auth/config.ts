/**
 * Auth constants. No `server-only` here: proxy.ts imports cookie names.
 */
const isProd = process.env.NODE_ENV === "production";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;
/** A session can be refreshed for at most this long after login. */
export const SESSION_ABSOLUTE_TTL_SECONDS = 30 * 24 * 60 * 60;
/** Staff sessions are short-lived: one working day. */
export const STAFF_SESSION_ABSOLUTE_TTL_SECONDS = 8 * 60 * 60;

/** Minimum password length for staff accounts (players: 8). */
export const STAFF_MIN_PASSWORD_LENGTH = 12;

export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_SECONDS = 15 * 60;

export const TOKEN_ISSUER = "testcasino";
export const TOKEN_AUDIENCE = "testcasino:api";

/**
 * Cookie prefixes make browsers enforce Secure (and host-only for __Host-).
 * They require HTTPS, so plain names are used in local dev.
 */
export const COOKIE_NAMES = {
  access: isProd ? "__Host-casino_at" : "casino_at",
  refresh: isProd ? "__Secure-casino_rt" : "casino_rt",
  csrf: isProd ? "__Host-casino_csrf" : "casino_csrf",
} as const;

/** Refresh cookie is only sent to the auth endpoints. */
export const REFRESH_COOKIE_PATH = "/api/auth";

export const CSRF_HEADER = "x-csrf-token";
