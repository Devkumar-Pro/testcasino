import type { z } from "zod";
import type { ApiErrorPayload } from "@/lib/api/errors";

export type FieldErrors = Partial<Record<string, string>>;

/** First message per field from a failed zod parse. */
export function zodFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

/** Field errors returned by the server's VALIDATION_ERROR response. */
export function serverFieldErrors(error: ApiErrorPayload | null): FieldErrors {
  const out: FieldErrors = {};
  for (const item of error?.fieldErrors ?? []) {
    if (item.path && !out[item.path]) out[item.path] = item.message;
  }
  return out;
}

export function formErrorMessage(error: ApiErrorPayload | null): string | null {
  if (!error) return null;
  if (error.code === "RATE_LIMITED" && error.retryAfterSeconds) {
    const minutes = Math.ceil(error.retryAfterSeconds / 60);
    return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
  }
  return error.message;
}
