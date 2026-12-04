import { EncryptJWT, jwtDecrypt } from "jose";
import { isRole, type AppRole } from "@/lib/auth/roles";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  TOKEN_AUDIENCE,
  TOKEN_ISSUER,
} from "@/lib/auth/config";

/**
 * Access tokens are encrypted JWTs (JWE, dir + A256GCM): the claims cannot be
 * read or altered without AUTH_ACCESS_KEY. No `server-only` import because
 * proxy.ts uses verifyAccessToken; this file reads process.env directly.
 */
export type AccessTokenClaims = {
  /** User id */
  sub: string;
  /** Session id */
  sid: string;
  role: AppRole;
};

let cachedKey: Uint8Array | undefined;

function getKey(): Uint8Array {
  if (!cachedKey) {
    const raw = process.env.AUTH_ACCESS_KEY;
    const key = raw ? Buffer.from(raw, "base64") : undefined;
    if (!key || key.length !== 32) {
      throw new Error("AUTH_ACCESS_KEY must be 32 bytes, base64-encoded");
    }
    cachedKey = new Uint8Array(key);
  }
  return cachedKey;
}

export async function createAccessToken(claims: AccessTokenClaims): Promise<string> {
  return new EncryptJWT({ sid: claims.sid, role: claims.role })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setSubject(claims.sub)
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .encrypt(getKey());
}

/** Returns claims, or null if the token is missing, tampered with or expired. */
export async function verifyAccessToken(
  token: string | undefined,
): Promise<AccessTokenClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtDecrypt(token, getKey(), {
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      keyManagementAlgorithms: ["dir"],
      contentEncryptionAlgorithms: ["A256GCM"],
    });
    const { sub, sid, role } = payload;
    if (typeof sub !== "string" || typeof sid !== "string" || !isRole(role)) {
      return null;
    }
    return { sub, sid, role };
  } catch {
    return null;
  }
}
