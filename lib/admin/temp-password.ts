import { randomBytes } from "node:crypto";

/**
 * One-time password for a new staff account: 24 chars of base64url (144 bits).
 * Shown once to the creating super admin, never stored in plain text, and must be
 * changed at first sign-in.
 */
export function generateTemporaryPassword(): string {
  return randomBytes(18).toString("base64url");
}
