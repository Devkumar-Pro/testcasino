import { z } from "zod";
import { emailSchema } from "../validation/auth";
import { STAFF_MIN_PASSWORD_LENGTH } from "./config";

/**
 * Break-glass recovery for an existing SUPER_ADMIN. No server-only imports:
 * runs from prisma/reset-super-admin.ts with direct DB access.
 *
 * Only resets an account that is already a SUPER_ADMIN: it never creates
 * accounts or promotes anyone. The new password is temporary (must be changed
 * at next sign-in), lockout/disabled state is cleared, every session is
 * revoked and an audit row is written, all in one transaction.
 */
const inputSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(STAFF_MIN_PASSWORD_LENGTH, `must be at least ${STAFF_MIN_PASSWORD_LENGTH} characters`)
    .max(128),
});

/** The minimal DB surface needed, so this is testable without Postgres. */
export type ResetDb = {
  $transaction<T>(fn: (tx: ResetTx) => Promise<T>): Promise<T>;
};
export type ResetTx = {
  user: {
    findUnique(args: {
      where: { email: string };
      select: { id: true; role: true; disabledAt: true };
    }): Promise<{ id: string; role: string; disabledAt: Date | null } | null>;
    update(args: {
      where: { id: string };
      data: {
        passwordHash: string;
        mustChangePassword: true;
        failedLoginCount: 0;
        lockedUntil: null;
        disabledAt: null;
      };
      select: { id: true };
    }): Promise<{ id: string }>;
  };
  session: {
    updateMany(args: { where: { userId: string; revokedAt: null }; data: { revokedAt: Date } }): Promise<unknown>;
  };
  auditLog: {
    create(args: {
      data: {
        action: "PASSWORD_CHANGED";
        actorId: null;
        targetUserId: string;
        metadata: { via: "recovery-script"; reenabled: boolean };
      };
    }): Promise<unknown>;
  };
};

export type ResetResult = { status: "reset"; id: string; reenabled: boolean };

export async function resetSuperAdmin(
  db: ResetDb,
  raw: { email: string | undefined; password: string | undefined },
  hash: (password: string) => Promise<string>,
): Promise<ResetResult> {
  const parsed = inputSchema.safeParse(raw);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((i) => `${i.path[0] === "email" ? "RESET_SUPERADMIN_EMAIL" : "RESET_SUPERADMIN_PASSWORD"} ${i.message}`)
      .join("; ");
    throw new Error(`Cannot reset super admin: ${problems}`);
  }
  const { email, password } = parsed.data;
  const passwordHash = await hash(password);

  return db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { email },
      select: { id: true, role: true, disabledAt: true },
    });
    // Same message either way: don't reveal whether a non-admin account exists.
    if (!user || user.role !== "SUPER_ADMIN") {
      throw new Error("Cannot reset super admin: no SUPER_ADMIN account has that email");
    }

    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: true, failedLoginCount: 0, lockedUntil: null, disabledAt: null },
      select: { id: true },
    });
    await tx.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    const reenabled = user.disabledAt !== null;
    await tx.auditLog.create({
      data: {
        action: "PASSWORD_CHANGED",
        actorId: null,
        targetUserId: user.id,
        metadata: { via: "recovery-script", reenabled },
      },
    });
    return { status: "reset", id: user.id, reenabled } as const;
  });
}
