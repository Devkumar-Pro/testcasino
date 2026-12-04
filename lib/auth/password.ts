import "server-only";
import { hash, verify } from "@node-rs/argon2";
import { ARGON2_OPTIONS as OPTIONS } from "@/lib/auth/argon2-options";

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Hash to verify against when the email doesn't exist, so a login for an unknown
 * account takes as long as one for a real account (no user enumeration by timing).
 */
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword("dummy-password-for-timing-equalization");
  return dummyHash;
}
