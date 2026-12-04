/** @jest-environment node */
import { seedSuperAdmin, type SeedDb, type SeedTx } from "@/lib/auth/seed-super-admin";

function fakeDb({ superAdmins = 0, existingEmail = null as string | null } = {}) {
  const created: unknown[] = [];
  const audits: unknown[] = [];
  const tx: SeedTx = {
    user: {
      count: async () => superAdmins,
      findUnique: async ({ where }) => (where.email === existingEmail ? { id: "existing" } : null),
      create: async (args) => {
        created.push(args.data);
        return { id: "new-id" };
      },
    },
    auditLog: {
      create: async (args) => {
        audits.push(args.data);
        return {};
      },
    },
  };
  const db: SeedDb = { $transaction: (fn) => fn(tx) as never };
  return { db, created, audits };
}

const hash = jest.fn(async (p: string) => `hashed(${p.length})`);
const good = { email: " Owner@Example.com ", password: "a-long-temporary-pass" };

describe("seedSuperAdmin", () => {
  beforeEach(() => hash.mockClear());

  it("creates the first super admin with a forced password change and an audit entry", async () => {
    const { db, created, audits } = fakeDb();
    await expect(seedSuperAdmin(db, good, hash)).resolves.toEqual({ status: "created", id: "new-id" });

    expect(created).toEqual([
      { email: "owner@example.com", passwordHash: "hashed(21)", role: "SUPER_ADMIN", mustChangePassword: true },
    ]);
    expect(audits).toEqual([{ action: "SUPER_ADMIN_SEEDED", actorId: null, targetUserId: "new-id" }]);
  });

  it("does nothing once any super admin exists (no backdoor on re-run)", async () => {
    const { db, created } = fakeDb({ superAdmins: 1 });
    await expect(seedSuperAdmin(db, good, hash)).resolves.toEqual({
      status: "skipped",
      reason: "super-admin-exists",
    });
    expect(created).toHaveLength(0);
    expect(hash).not.toHaveBeenCalled();
  });

  it("skips even when env vars are missing, if a super admin exists", async () => {
    const { db } = fakeDb({ superAdmins: 2 });
    await expect(seedSuperAdmin(db, { email: undefined, password: undefined }, hash)).resolves.toMatchObject({
      status: "skipped",
    });
  });

  it("refuses missing or weak input without echoing the password", async () => {
    const { db, created } = fakeDb();
    const err = await seedSuperAdmin(db, { email: "owner@example.com", password: "short" }, hash).catch((e) => e);
    expect(err.message).toContain("SEED_SUPERADMIN_PASSWORD");
    expect(err.message).not.toContain("short");
    await expect(seedSuperAdmin(db, { email: "nope", password: undefined }, hash)).rejects.toThrow("SEED_SUPERADMIN_EMAIL");
    expect(created).toHaveLength(0);
  });

  it("never converts an existing account into staff", async () => {
    const { db, created } = fakeDb({ existingEmail: "owner@example.com" });
    await expect(seedSuperAdmin(db, good, hash)).rejects.toThrow("already belongs");
    expect(created).toHaveLength(0);
  });
});
