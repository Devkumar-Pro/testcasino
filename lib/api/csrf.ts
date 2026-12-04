import { bareHttp } from "@/lib/api/base";

/**
 * CSRF token held in memory only (never in localStorage, never in a JS-readable cookie).
 * Fetched lazily once; concurrent callers share the same request.
 */
let token: string | null = null;
let inflight: Promise<string> | null = null;

export function getCsrfToken(): Promise<string> {
  if (token) return Promise.resolve(token);
  inflight ??= bareHttp
    .get<{ success: true; data: { csrfToken: string } }>("/auth/csrf")
    .then((res) => {
      const value = res.data?.data?.csrfToken;
      if (typeof value !== "string" || value.length === 0) {
        throw new Error("Invalid CSRF response");
      }
      token = value;
      return value;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Drop the cached token (after a CSRF_FAILED response) so the next call fetches a new one. */
export function resetCsrfToken() {
  token = null;
}
