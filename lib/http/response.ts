import { NextResponse } from "next/server";
import type { ErrorCode } from "@/lib/http/errors";

/**
 * Response envelope for every API route:
 *   { success: true, data }  |  { success: false, error: { code, message, details? } }
 */
export type ApiSuccess<T> = { success: true; data: T };
export type ApiFailure = {
  success: false;
  error: { code: ErrorCode; message: string; details?: unknown };
};

const NO_STORE = { "Cache-Control": "no-store" };

export function ok<T>(data: T, init?: { status?: number }) {
  return NextResponse.json<ApiSuccess<T>>(
    { success: true, data },
    { status: init?.status ?? 200, headers: NO_STORE },
  );
}

export function fail(
  status: number,
  code: ErrorCode,
  message: string,
  details?: unknown,
  headers?: Record<string, string>,
) {
  return NextResponse.json<ApiFailure>(
    { success: false, error: { code, message, ...(details === undefined ? {} : { details }) } },
    { status, headers: { ...NO_STORE, ...headers } },
  );
}
