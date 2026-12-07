import { isStaff, type AppRole } from "@/lib/auth/roles";

/** Route constants shared by server and client code. */
export const ROUTES = {
  home: "/",
  login: "/login",
  register: "/register",
  lobby: "/lobby",
  account: "/account",
  changePassword: "/account/password",
  adminUsers: "/admin/users",
  adminBanners: "/admin/banners",
  adminThemes: "/admin/themes",
} as const;

export const DEFAULT_AFTER_LOGIN = ROUTES.lobby;

/** Landing page per role: players go to the lobby, staff to the admin area. */
export const homeFor = (role: AppRole) => (isStaff(role) ? ROUTES.adminUsers : ROUTES.lobby);

/** Pages that require a session. Keep in sync with app/(protected). */
export const PROTECTED_PREFIXES = [ROUTES.lobby, ROUTES.account, "/admin"] as const;

/** Auth pages: never valid as a post-login redirect target. */
const AUTH_PAGES = [ROUTES.login, ROUTES.register] as const;

const matchesPrefix = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

export const isProtectedPath = (pathname: string) =>
  PROTECTED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));

const MAX_NEXT_LENGTH = 2048;
const BASE = "http://internal.invalid";

/**
 * Validates a post-login redirect target (the `?next=` param) to prevent open redirects.
 * Only same-origin relative paths are allowed. Rejected: absolute URLs, protocol-relative
 * `//host`, backslash tricks (`/\host`), control characters, and auth pages (loops).
 */
export function safeNextPath(raw: unknown, fallback: string = DEFAULT_AFTER_LOGIN): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_NEXT_LENGTH) {
    return fallback;
  }
  if (!raw.startsWith("/") || raw.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(raw)) {
    return fallback;
  }

  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;
  if (AUTH_PAGES.some((page) => matchesPrefix(url.pathname, page))) return fallback;

  return `${url.pathname}${url.search}${url.hash}`;
}

export function loginPathWithNext(currentPath: string): string {
  const next = safeNextPath(currentPath, "");
  return next ? `${ROUTES.login}?next=${encodeURIComponent(next)}` : ROUTES.login;
}
