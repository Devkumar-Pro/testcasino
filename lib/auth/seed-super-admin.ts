import { z } from "zod";
import { emailSchema } from "../validation/auth";
import { STAFF_MIN_PASSWORD_LENGTH } from "./config";

/**
 * Creates the FIRST super admin. No server-only imports: runs from prisma/seed.ts.
 *
 * Safe to run repeatedly and in any environment: it does nothing once any
 * SUPER_ADMIN exists, so the seed can never be used to add a backdoor account later.
 * The account must change its password at first sign-in.
 */
const inputSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(STAFF_MIN_PASSWORD_LENGTH, `must be at least ${STAFF_MIN_PASSWORD_LENGTH} characters`)
    .max(128),
});

/** The minimal DB surface needed, so this is testable without Postgres. */
export type SeedDb = {
  $transaction<T>(fn: (tx: SeedTx) => Promise<T>): Promise<T>;
};
export type SeedTx = {
  user: {
    count(args: { where: { role: "SUPER_ADMIN" } }): Promise<number>;
    findUnique(args: { where: { email: string }; select: { id: true } }): Promise<{ id: string } | null>;
    create(args: {
      data: { email: string; passwordHash: string; role: "SUPER_ADMIN"; mustChangePassword: true };
      select: { id: true };
    }): Promise<{ id: string }>;
  };
  auditLog: {
    create(args: { data: { action: "SUPER_ADMIN_SEEDED"; actorId: null; targetUserId: string } }): Promise<unknown>;
  };
};

export type SeedResult =
  | { status: "created"; id: string }
  | { status: "skipped"; reason: "super-admin-exists" };

export async function seedSuperAdmin(
  db: SeedDb,
  raw: { email: string | undefined; password: string | undefined },
  hash: (password: string) => Promise<string>,
): Promise<SeedResult> {
  return db.$transaction(async (tx) => {
    if ((await tx.user.count({ where: { role: "SUPER_ADMIN" } })) > 0) {
      return { status: "skipped", reason: "super-admin-exists" } as const;
    }

    const parsed = inputSchema.safeParse(raw);
    if (!parsed.success) {
      const problems = parsed.error.issues
        .map((i) => `${i.path[0] === "email" ? "SEED_SUPERADMIN_EMAIL" : "SEED_SUPERADMIN_PASSWORD"} ${i.message}`)
        .join("; ");
      throw new Error(`Cannot seed super admin: ${problems}`);
    }
    const { email, password } = parsed.data;

    if (await tx.user.findUnique({ where: { email }, select: { id: true } })) {
      // Never turn an existing (player) account into staff.
      throw new Error("Cannot seed super admin: that email already belongs to an account");
    }

    const user = await tx.user.create({
      data: { email, passwordHash: await hash(password), role: "SUPER_ADMIN", mustChangePassword: true },
      select: { id: true },
    });
    await tx.auditLog.create({
      data: { action: "SUPER_ADMIN_SEEDED", actorId: null, targetUserId: user.id },
    });
    return { status: "created", id: user.id } as const;
  });
}
