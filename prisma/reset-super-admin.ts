/**
 * `npm run admin:reset-super-admin`: break-glass reset of an existing SUPER_ADMIN.
 *
 *   RESET_SUPERADMIN_EMAIL=owner@example.com
 *   RESET_SUPERADMIN_PASSWORD=<at least 12 chars>   (temporary: must be changed at next sign-in)
 *
 * Signs the account out everywhere, clears lockout/disabled state and writes an audit row.
 * Remove both variables from the environment afterwards.
 */
import "dotenv/config";
import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { ARGON2_OPTIONS } from "../lib/auth/argon2-options";
import { resetSuperAdmin, type ResetDb } from "../lib/auth/reset-super-admin";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const result = await resetSuperAdmin(
      prisma as unknown as ResetDb,
      {
        email: process.env.RESET_SUPERADMIN_EMAIL,
        password: process.env.RESET_SUPERADMIN_PASSWORD,
      },
      (password) => hash(password, ARGON2_OPTIONS),
    );
    console.log(
      `Super admin reset${result.reenabled ? " and re-enabled" : ""}. ` +
        "Sign in with the temporary password and change it, then remove the RESET_* variables.",
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  // Message only: never print env values.
  console.error(err instanceof Error ? err.message : "Reset failed");
  process.exit(1);
});
