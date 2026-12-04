import "server-only";
import type { AuditAction, Prisma } from "@/lib/generated/prisma/client";

export type AuditEntry = {
  action: AuditAction;
  actorId: string | null;
  targetUserId?: string | null;
  /** Small, non-sensitive details. Never passwords, tokens or hashes. */
  metadata?: Prisma.InputJsonValue;
  ip?: string | null;
};

type AuditWriter = { auditLog: Pick<Prisma.TransactionClient["auditLog"], "create"> };

/** Write inside the same transaction as the change it records, so neither can exist alone. */
export async function writeAudit(db: AuditWriter, entry: AuditEntry) {
  await db.auditLog.create({
    data: {
      action: entry.action,
      actorId: entry.actorId,
      targetUserId: entry.targetUserId ?? null,
      metadata: entry.metadata,
      ip: entry.ip ?? null,
    },
  });
}
