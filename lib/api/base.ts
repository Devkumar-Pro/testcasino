import axios, { type CreateAxiosDefaults } from "axios";

export const CSRF_HEADER = "X-CSRF-Token";

/**
 * Shared Axios defaults.
 * - Relative baseURL + allowAbsoluteUrls:false: a request can never be sent to another
 *   origin, even if a URL is built from user input.
 * - Same-origin credentials only; cookies are HttpOnly and never touched by JS.
 */
export const baseConfig: CreateAxiosDefaults = {
  baseURL: "/api",
  allowAbsoluteUrls: false,
  withCredentials: false,
  timeout: 15_000,
  headers: { Accept: "application/json" },
  // Axios' built-in XSRF cookie reading is unused: our CSRF cookie is HttpOnly.
  xsrfCookieName: undefined,
  xsrfHeaderName: undefined,
};

/** Bare instance for the CSRF and refresh calls: no interceptors, so no recursion. */
export const bareHttp = axios.create(baseConfig);
