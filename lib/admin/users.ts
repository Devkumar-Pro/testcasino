import "server-only";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/http/errors";
import { hashPassword } from "@/lib/auth/password";
import type { AppRole, StaffRole } from "@/lib/auth/roles";
import { writeAudit } from "@/lib/admin/audit";
import { canCreateStaff, checkUserChange, type Actor, type UserChange } from "@/lib/admin/policy";
import { generateTemporaryPassword } from "@/lib/admin/temp-password";
import { Prisma } from "@/lib/generated/prisma/client";

/** What staff see about a user. No password hash, no session data. */
export type AdminUserView = {
  id: string;
  email: string;
  role: AppRole;
  createdAt: Date;
  disabledAt: Date | null;
  mustChangePassword: boolean;
  lockedUntil: Date | null;
};

const VIEW_SELECT = {
  id: true,
  email: true,
  role: true,
  createdAt: true,
  disabledAt: true,
  mustChangePassword: true,
  lockedUntil: true,
} as const;

export async function listUsers(params: {
  q?: string;
  role?: AppRole;
  cursor?: string;
  limit: number;
}): Promise<{ users: AdminUserView[]; nextCursor: string | null }> {
  const rows = await getDb().user.findMany({
    where: {
      ...(params.q ? { email: { contains: params.q, mode: "insensitive" as const } } : {}),
      ...(params.role ? { role: params.role } : {}),
    },
    select: VIEW_SELECT,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: params.limit + 1,
    ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > params.limit;
  const users = hasMore ? rows.slice(0, params.limit) : rows;
  return { users, nextCursor: hasMore ? users[users.length - 1].id : null };
}

/** Creates a staff account with a one-time password. Only a SUPER_ADMIN may call this. */
export async function createStaff(
  actor: Actor,
  input: { email: string; role: StaffRole },
  ip: string,
): Promise<{ user: AdminUserView; temporaryPassword: string }> {
  if (!canCreateStaff(actor)) throw new AppError(403, "FORBIDDEN", "Only a super admin can create staff");

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  try {
    const user = await getDb().$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          role: input.role,
          mustChangePassword: true,
          createdById: actor.id,
        },
        select: VIEW_SELECT,
      });
      await writeAudit(tx, {
        action: "STAFF_CREATED",
        actorId: actor.id,
        targetUserId: created.id,
        metadata: { role: input.role },
        ip,
      });
      return created;
    });
    return { user, temporaryPassword };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError(409, "EMAIL_TAKEN", "An account with this email already exists");
    }
    throw err;
  }
}

const MAX_SERIALIZATION_RETRIES = 3;

/**
 * Changes a user's role and/or disabled status.
 * Runs SERIALIZABLE so two super admins demoting each other at the same moment can't
 * both pass the "last super admin" check. Any change revokes all of the target's sessions.
 */
export async function updateUser(
  actor: Actor,
  targetId: string,
  change: UserChange,
  ip: string,
): Promise<AdminUserView> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await getDb().$transaction(
        async (tx) => {
          const target = await tx.user.findUnique({ where: { id: targetId }, select: VIEW_SELECT });
          if (!target) throw new AppError(404, "NOT_FOUND", "User not found");

          const activeSuperAdmins = await tx.user.count({
            where: { role: "SUPER_ADMIN", disabledAt: null },
          });
          const verdict = checkUserChange(
            actor,
            { id: target.id, role: target.role, disabled: target.disabledAt !== null },
            change,
            activeSuperAdmins,
          );
          if (!verdict.ok) throw new AppError(verdict.status, verdict.code, verdict.message);

          const now = new Date();
          const roleChanged = change.role !== undefined && change.role !== target.role;
          const disabledChanged =
            change.disabled !== undefined && change.disabled !== (target.disabledAt !== null);

          const updated = await tx.user.update({
            where: { id: target.id },
            data: {
              ...(roleChanged ? { role: change.role } : {}),
              ...(disabledChanged
                ? change.disabled
                  ? { disabledAt: now }
                  : { disabledAt: null, failedLoginCount: 0, lockedUntil: null }
                : {}),
            },
            select: VIEW_SELECT,
          });

          // Force a fresh sign-in under the new role/status on every device.
          await tx.session.updateMany({
            where: { userId: target.id, revokedAt: null },
            data: { revokedAt: now },
          });

          if (roleChanged) {
            await writeAudit(tx, {
              action: "ROLE_CHANGED",
              actorId: actor.id,
              targetUserId: target.id,
              metadata: { from: target.role, to: change.role! },
              ip,
            });
          }
          if (disabledChanged) {
            await writeAudit(tx, {
              action: change.disabled ? "USER_DISABLED" : "USER_ENABLED",
              actorId: actor.id,
              targetUserId: target.id,
              ip,
            });
          }
          return updated;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (err) {
      const conflict = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2034";
      if (conflict && attempt < MAX_SERIALIZATION_RETRIES) continue;
      if (conflict) throw new AppError(409, "CONFLICT", "Another change happened at the same time; try again");
      throw err;
    }
  }
}
