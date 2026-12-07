/** @jest-environment node */
import { resetSuperAdmin, type ResetDb, type ResetTx } from "@/lib/auth/reset-super-admin";

type Existing = { id: string; role: string; disabledAt: Date | null } | null;

function fakeDb(existing: Existing) {
  const updates: unknown[] = [];
  const revokes: unknown[] = [];
  const audits: unknown[] = [];
  const tx: ResetTx = {
    user: {
      findUnique: async () => existing,
      update: async (args) => {
        updates.push(args);
        return { id: args.where.id };
      },
    },
    session: {
      updateMany: async (args) => {
        revokes.push(args.where);
        return { count: 2 };
      },
    },
    auditLog: {
      create: async (args) => {
        audits.push(args.data);
        return {};
      },
    },
  };
  const db: ResetDb = { $transaction: (fn) => fn(tx) as never };
  return { db, updates, revokes, audits };
}

const hash = jest.fn(async (p: string) => `hashed(${p.length})`);
const good = { email: " Owner@Example.com ", password: "a-new-temporary-pass" };
const superAdmin = { id: "sa-1", role: "SUPER_ADMIN", disabledAt: null };

describe("resetSuperAdmin", () => {
  beforeEach(() => hash.mockClear());

  it("sets a temporary password, clears lockout, revokes sessions and audits", async () => {
    const { db, updates, revokes, audits } = fakeDb(superAdmin);
    await expect(resetSuperAdmin(db, good, hash)).resolves.toEqual({ status: "reset", id: "sa-1", reenabled: false });

    expect(updates).toEqual([
      {
        where: { id: "sa-1" },
        data: {
          passwordHash: "hashed(20)",
          mustChangePassword: true,
          failedLoginCount: 0,
          lockedUntil: null,
          disabledAt: null,
        },
        select: { id: true },
      },
    ]);
    expect(revokes).toEqual([{ userId: "sa-1", revokedAt: null }]);
    expect(audits).toEqual([
      {
        action: "PASSWORD_CHANGED",
        actorId: null,
        targetUserId: "sa-1",
        metadata: { via: "recovery-script", reenabled: false },
      },
    ]);
  });

  it("re-enables a disabled super admin and records it", async () => {
    const { db, audits } = fakeDb({ ...superAdmin, disabledAt: new Date() });
    await expect(resetSuperAdmin(db, good, hash)).resolves.toMatchObject({ reenabled: true });
    expect(audits).toEqual([expect.objectContaining({ metadata: { via: "recovery-script", reenabled: true } })]);
  });

  it.each([
    ["no account", null],
    ["a player", { id: "p-1", role: "PLAYER", disabledAt: null }],
    ["an admin", { id: "a-1", role: "ADMIN", disabledAt: null }],
  ])("refuses %s without changing anything", async (_label, existing) => {
    const { db, updates, revokes, audits } = fakeDb(existing);
    await expect(resetSuperAdmin(db, good, hash)).rejects.toThrow("no SUPER_ADMIN account has that email");
    expect(updates).toHaveLength(0);
    expect(revokes).toHaveLength(0);
    expect(audits).toHaveLength(0);
  });

  it("refuses missing or weak input without echoing the password", async () => {
    const { db, updates } = fakeDb(superAdmin);
    const err = await resetSuperAdmin(db, { email: "owner@example.com", password: "short" }, hash).catch((e) => e);
    expect(err.message).toContain("RESET_SUPERADMIN_PASSWORD");
    expect(err.message).not.toContain("short");
    await expect(resetSuperAdmin(db, { email: "nope", password: undefined }, hash)).rejects.toThrow(
      "RESET_SUPERADMIN_EMAIL",
    );
    expect(hash).not.toHaveBeenCalled();
    expect(updates).toHaveLength(0);
  });
});
