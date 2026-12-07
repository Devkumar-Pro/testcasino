/**
 * Sidebar collapsed/expanded preference. A plain UI cookie (not HttpOnly, holds no
 * user data) so the server can render the right width on first paint without a flash.
 */
export const SIDEBAR_COOKIE = "sidebar_collapsed";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export const parseSidebarCollapsed = (value: string | undefined) => value === "1";

/** Browser only. */
export function writeSidebarCollapsed(collapsed: boolean) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${SIDEBAR_COOKIE}=${collapsed ? "1" : "0"}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secure}`;
}
