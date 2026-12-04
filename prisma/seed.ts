/**
 * `npm run db:seed`: creates the first SUPER_ADMIN from env, then does nothing on later runs.
 *
 *   SEED_SUPERADMIN_EMAIL=owner@example.com
 *   SEED_SUPERADMIN_PASSWORD=<at least 12 chars>   (temporary: must be changed at first sign-in)
 *
 * Remove both variables from the environment after the first run.
 */
import "dotenv/config";
import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { ARGON2_OPTIONS } from "../lib/auth/argon2-options";
import { seedSuperAdmin, type SeedDb } from "../lib/auth/seed-super-admin";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const result = await seedSuperAdmin(
      prisma as unknown as SeedDb,
      {
        email: process.env.SEED_SUPERADMIN_EMAIL,
        password: process.env.SEED_SUPERADMIN_PASSWORD,
      },
      (password) => hash(password, ARGON2_OPTIONS),
    );

    if (result.status === "created") {
      console.log("Super admin created. Sign in and change the password, then remove the SEED_* variables.");
    } else {
      console.log("A super admin already exists; nothing to do.");
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  // Message only: never print env values.
  console.error(err instanceof Error ? err.message : "Seed failed");
  process.exit(1);
});
