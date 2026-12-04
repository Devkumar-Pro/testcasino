import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** 256-bit random token, base64url. */
export function generateOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Refresh tokens are high-entropy, so a fast unsalted hash is sufficient for lookup. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
