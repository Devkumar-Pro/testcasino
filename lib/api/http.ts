import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { baseConfig, CSRF_HEADER } from "@/lib/api/base";
import { getCsrfToken, resetCsrfToken } from "@/lib/api/csrf";
import { toApiError } from "@/lib/api/errors";
import { refreshSession } from "@/lib/auth/client/refresh";

/**
 * The app's only API client. Services use this; components never call Axios directly.
 *  - Adds X-CSRF-Token to state-changing requests.
 *  - 403 CSRF_FAILED: fetch a fresh token and retry once.
 *  - 401 on a protected call: refresh the session (coordinated) and retry once.
 *  - Rejects with a normalized ApiErrorPayload, never a raw Axios error.
 */
export const http = axios.create(baseConfig);

type RetriableConfig = InternalAxiosRequestConfig & {
  _csrfRetried?: boolean;
  _authRetried?: boolean;
};

const SAFE_METHODS = new Set(["get", "head", "options"]);

/** Endpoints whose 401 means "bad credentials" or "no session", never "refresh and retry". */
const NO_AUTH_RETRY = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout", "/auth/csrf"];

type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

/** Notified when a refresh fails mid-request (the user must sign in again). */
export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

const passwordChangeListeners = new Set<() => void>();

/** Notified when the server refuses a call until the user replaces a temporary password. */
export function onPasswordChangeRequired(listener: () => void): () => void {
  passwordChangeListeners.add(listener);
  return () => passwordChangeListeners.delete(listener);
}

http.interceptors.request.use(async (config) => {
  if (!SAFE_METHODS.has((config.method ?? "get").toLowerCase())) {
    config.headers.set(CSRF_HEADER, await getCsrfToken());
  }
  return config;
});

http.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as RetriableConfig | undefined;
  const status = error.response?.status;
  const code = (error.response?.data as { error?: { code?: string } } | undefined)?.error?.code;

  if (config && status === 403 && code === "CSRF_FAILED" && !config._csrfRetried) {
    config._csrfRetried = true;
    resetCsrfToken();
    return http(config);
  }

  const url = config?.url ?? "";
  if (config && status === 401 && !config._authRetried && !NO_AUTH_RETRY.includes(url)) {
    config._authRetried = true;
    if (await refreshSession()) return http(config);
    sessionExpiredListeners.forEach((listener) => listener());
  }

  if (status === 403 && code === "PASSWORD_CHANGE_REQUIRED") {
    passwordChangeListeners.forEach((listener) => listener());
  }

  return Promise.reject(toApiError(error));
});
