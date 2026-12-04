import { isAxiosError } from "axios";
import { bareHttp, CSRF_HEADER } from "@/lib/api/base";
import { getCsrfToken, resetCsrfToken } from "@/lib/api/csrf";
import { postAuthEvent, subscribeAuthEvents } from "@/lib/auth/client/broadcast";

/**
 * Session refresh, coordinated so only ONE refresh runs at a time across all tabs.
 *
 * Refresh tokens are single use and the server revokes the session when one is reused.
 * Two tabs refreshing at once with the same cookie would look like token theft and
 * log the user out. So:
 *  - within a tab, concurrent callers share one in-flight promise;
 *  - across tabs, a Web Lock serializes refreshes, and a tab that waited checks whether
 *    another tab already refreshed (cookies are shared) before calling the server.
 */
const LOCK_NAME = "casino-auth-refresh";

let inflight: Promise<boolean> | null = null;
let lastRefreshedAt = 0;

if (typeof window !== "undefined") {
  subscribeAuthEvents((event) => {
    if (event.type === "refreshed") lastRefreshedAt = Math.max(lastRefreshedAt, event.at);
  });
}

async function callRefresh(retryOnCsrf = true): Promise<boolean> {
  try {
    await bareHttp.post("/auth/refresh", null, {
      headers: { [CSRF_HEADER]: await getCsrfToken() },
    });
    return true;
  } catch (err) {
    const code = isAxiosError(err) ? err.response?.data?.error?.code : undefined;
    if (code === "CSRF_FAILED" && retryOnCsrf) {
      resetCsrfToken();
      return callRefresh(false);
    }
    return false;
  }
}

async function coordinatedRefresh(): Promise<boolean> {
  const requestedAt = Date.now();

  const run = async () => {
    // Another tab refreshed while this one waited for the lock: the new cookies are already set.
    if (lastRefreshedAt >= requestedAt) return true;
    const ok = await callRefresh();
    if (ok) {
      lastRefreshedAt = Date.now();
      postAuthEvent({ type: "refreshed", at: lastRefreshedAt });
    }
    return ok;
  };

  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request(LOCK_NAME, run);
  }
  return run();
}

/** Resolves true if the session was refreshed (by this tab or another), false if signed out. */
export function refreshSession(): Promise<boolean> {
  inflight ??= coordinatedRefresh().finally(() => {
    inflight = null;
  });
  return inflight;
}
