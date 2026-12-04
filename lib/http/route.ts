import "server-only";
import type { NextRequest } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { AppError } from "@/lib/http/errors";
import { fail } from "@/lib/http/response";
import { assertCsrf } from "@/lib/auth/csrf";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

type Options = {
  /** Set false only for endpoints that must accept cross-site requests (e.g. webhooks). */
  csrf?: boolean;
};

/**
 * Wraps a route handler with:
 * - CSRF + Origin checks on state-changing methods
 * - one error format (AppError -> its status; anything else -> 500, no internals leaked)
 */
export function apiRoute<Ctx = unknown>(
  handler: (req: NextRequest, ctx: Ctx) => Promise<Response>,
  options: Options = {},
) {
  return async (req: NextRequest, ctx: Ctx): Promise<Response> => {
    try {
      if (options.csrf !== false && !SAFE_METHODS.has(req.method)) {
        assertCsrf(req);
      }
      return await handler(req, ctx);
    } catch (err) {
      // Let Next's internal control-flow errors (prerender bailout, redirect, notFound) through.
      unstable_rethrow(err);
      if (err instanceof AppError) {
        return fail(err.status, err.code, err.message, err.details, err.headers);
      }
      // Log only the error itself: never request bodies, cookies or headers.
      console.error(`[api] ${req.method} ${req.nextUrl.pathname} failed:`, err);
      return fail(500, "INTERNAL_ERROR", "Something went wrong");
    }
  };
}
