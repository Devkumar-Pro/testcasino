import "server-only";
import type { NextRequest } from "next/server";
import type { z } from "zod";
import { AppError } from "@/lib/http/errors";
import { getEnv } from "@/lib/env";

const MAX_JSON_BYTES = 16 * 1024;

/** Reads a JSON body with a size cap and validates it. Throws AppError on failure. */
export async function parseJson<S extends z.ZodType>(
  req: NextRequest,
  schema: S,
): Promise<z.infer<S>> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_JSON_BYTES) {
    throw new AppError(413, "PAYLOAD_TOO_LARGE", "Request body too large");
  }
  const text = await req.text();
  if (Buffer.byteLength(text) > MAX_JSON_BYTES) {
    throw new AppError(413, "PAYLOAD_TOO_LARGE", "Request body too large");
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new AppError(400, "BAD_REQUEST", "Request body must be valid JSON");
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Invalid request",
      parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }
  return parsed.data;
}

/**
 * Client IP for rate limiting and session metadata.
 *
 * X-Forwarded-For is a list the client can prepend anything to, so it is read
 * from the right: with N trusted proxies, the Nth entry from the end is the
 * address the outermost trusted proxy saw. With 0 hops the header is ignored.
 */
export function getClientIp(req: NextRequest, hops = getEnv().TRUST_PROXY_HOPS): string {
  if (hops === 0) return "direct";
  const chain = (req.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return chain[chain.length - hops] ?? "unknown";
}

export function getUserAgent(req: NextRequest): string | null {
  return req.headers.get("user-agent")?.slice(0, 512) ?? null;
}
