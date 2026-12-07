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

const tooLarge = () => new AppError(413, "PAYLOAD_TOO_LARGE", "Request body too large");

/** Reads the body, aborting as soon as it passes `maxBytes` (Content-Length can be absent or wrong). */
async function readBodyCapped(req: NextRequest, maxBytes: number): Promise<Blob> {
  if (!req.body) return new Blob([]);
  const reader = req.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw tooLarge();
    }
    chunks.push(value);
  }
  return new Blob(chunks);
}

/**
 * Reads a multipart/form-data body with a size cap. Text fields are validated with
 * `schema` (unknown keys stripped, like parseJson); files are returned by field name
 * for the caller to validate. Throws AppError on failure.
 */
export async function parseMultipart<S extends z.ZodType>(
  req: NextRequest,
  schema: S,
  options: { maxBytes: number },
): Promise<{ fields: z.infer<S>; files: Map<string, File> }> {
  const contentType = req.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;/i.test(contentType)) {
    throw new AppError(400, "BAD_REQUEST", "Request body must be multipart/form-data");
  }
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > options.maxBytes) throw tooLarge();

  const body = await readBodyCapped(req, options.maxBytes);
  let form: FormData;
  try {
    form = await new Response(body, { headers: { "content-type": contentType } }).formData();
  } catch {
    throw new AppError(400, "BAD_REQUEST", "Malformed multipart body");
  }

  const raw: Record<string, string> = {};
  const files = new Map<string, File>();
  for (const [key, value] of form.entries()) {
    if (typeof value === "string") {
      if (!(key in raw)) raw[key] = value;
    } else if (!files.has(key)) {
      files.set(key, value);
    }
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Invalid request",
      parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }
  return { fields: parsed.data, files };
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
