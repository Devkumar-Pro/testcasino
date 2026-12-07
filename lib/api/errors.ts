import { isAxiosError } from "axios";
import type { ErrorCode } from "@/lib/http/errors";

export type ClientErrorCode = ErrorCode | "NETWORK_ERROR" | "TIMEOUT";

export type FieldError = { path: string; message: string };

/** Serializable error shape stored in Redux (no class instances in state). */
export type ApiErrorPayload = {
  code: ClientErrorCode;
  status: number | null;
  message: string;
  fieldErrors?: FieldError[];
  retryAfterSeconds?: number;
};

function isFieldErrors(value: unknown): value is FieldError[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as FieldError).path === "string" &&
        typeof (item as FieldError).message === "string",
    )
  );
}

const isClientErrorCode = (value: unknown): value is ClientErrorCode =>
  typeof value === "string" && Object.hasOwn(USER_MESSAGES, value);

/** Already normalized (the http.ts interceptor rejects with this shape). */
function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  if (typeof value !== "object" || value === null) return false;
  const { code, status } = value as Partial<ApiErrorPayload>;
  return isClientErrorCode(code) && (status === null || typeof status === "number");
}

/**
 * Normalizes anything thrown by the HTTP layer. Never exposes raw server bodies.
 * Idempotent: an already-normalized payload keeps its code (thunks call this on what
 * the interceptor rejected with); its message is re-derived from the fixed copy.
 */
export function toApiError(error: unknown): ApiErrorPayload {
  if (isApiErrorPayload(error)) {
    return { ...error, message: USER_MESSAGES[error.code] };
  }
  if (isAxiosError(error)) {
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return { code: "TIMEOUT", status: null, message: USER_MESSAGES.TIMEOUT };
    }
    if (!error.response) {
      return { code: "NETWORK_ERROR", status: null, message: USER_MESSAGES.NETWORK_ERROR };
    }

    const { status, data, headers } = error.response;
    const body = (data as { error?: { code?: unknown; details?: unknown } } | undefined)?.error;
    const code = (typeof body?.code === "string" ? body.code : "INTERNAL_ERROR") as ClientErrorCode;
    const retryAfter = Number(headers?.["retry-after"]);

    return {
      code,
      status,
      message: USER_MESSAGES[code] ?? USER_MESSAGES.INTERNAL_ERROR,
      ...(isFieldErrors(body?.details) ? { fieldErrors: body.details } : {}),
      ...(Number.isFinite(retryAfter) && retryAfter > 0 ? { retryAfterSeconds: retryAfter } : {}),
    };
  }
  return { code: "INTERNAL_ERROR", status: null, message: USER_MESSAGES.INTERNAL_ERROR };
}

/** Fixed, user-facing copy per error code. */
export const USER_MESSAGES: Record<ClientErrorCode, string> = {
  BAD_REQUEST: "Something was wrong with that request.",
  VALIDATION_ERROR: "Please check the highlighted fields.",
  UNAUTHORIZED: "Your session has ended. Please sign in again.",
  FORBIDDEN: "You don't have access to that.",
  CSRF_FAILED: "Your session token expired. Please try again.",
  INVALID_CREDENTIALS: "Invalid email or password.",
  EMAIL_TAKEN: "An account with this email already exists.",
  PAYLOAD_TOO_LARGE: "That request was too large.",
  RATE_LIMITED: "Too many attempts. Please wait and try again.",
  NOT_FOUND: "That item no longer exists.",
  CONFLICT: "That change conflicts with the current state. Refresh and try again.",
  PASSWORD_CHANGE_REQUIRED: "You need to set a new password before continuing.",
  SERVICE_UNAVAILABLE: "The service is temporarily unavailable. Please try again shortly.",
  INTERNAL_ERROR: "Something went wrong. Please try again.",
  NETWORK_ERROR: "Can't reach the server. Check your connection.",
  TIMEOUT: "The request timed out. Please try again.",
};
