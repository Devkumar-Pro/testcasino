/** @jest-environment node */
import { Prisma } from "@/lib/generated/prisma/client";

type Row = {
  id: string;
  email: string;
  role: "PLAYER" | "ADMIN" | "SUPER_ADMIN";
  createdAt: Date;
  disabledAt: Date | null;
  mustChangePassword: boolean;
  lockedUntil: Date | null;
};

const state = {
  users: new Map<string, Row>(),
  sessionsRevokedFor: [] as string[],
  audits: [] as { action: string; targetUserId?: string | null }[],
  failNextWithConflict: 0,
  transactions: [] as unknown[],
};

const tx = {
  user: {
    findUnique: async ({ where }: { where: { id: string } }) => state.users.get(where.id) ?? null,
    count: async () =>
      [...state.users.values()].filter((u) => u.role === "SUPER_ADMIN" && !u.disabledAt).length,
    update: async ({ where, data }: { where: { id: string }; data: Partial<Row> }) => {
      const next = { ...state.users.get(where.id)!, ...data };
      state.users.set(where.id, next);
      return next;
    },
  },
  session: {
    updateMany: async ({ where }: { where: { userId: string } }) => {
      state.sessionsRevokedFor.push(where.userId);
      return { count: 1 };
    },
  },
  auditLog: {
    create: async ({ data }: { data: { action: string; targetUserId?: string | null } }) => {
      state.audits.push(data);
      return {};
    },
  },
};

jest.mock("@/lib/db", () => ({
  getDb: () => ({
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>, options: unknown) => {
      state.transactions.push(options);
      if (state.failNextWithConflict > 0) {
        state.failNextWithConflict--;
        throw new Prisma.PrismaClientKnownRequestError("conflict", { code: "P2034", clientVersion: "test" });
      }
      return fn(tx);
    },
  }),
}));

import { updateUser } from "@/lib/admin/users";

const row = (id: string, role: Row["role"], disabled = false): Row => ({
  id,
  email: `${id}@x.co`,
  role,
  createdAt: new Date(0),
  disabledAt: disabled ? new Date(0) : null,
  mustChangePassword: false,
  lockedUntil: null,
});

const SUPER = { id: "sa1", role: "SUPER_ADMIN" as const };

beforeEach(() => {
  state.users = new Map([
    ["sa1", row("sa1", "SUPER_ADMIN")],
    ["sa2", row("sa2", "SUPER_ADMIN")],
    ["ad1", row("ad1", "ADMIN")],
    ["pl1", row("pl1", "PLAYER")],
  ]);
  state.sessionsRevokedFor = [];
  state.audits = [];
  state.failNextWithConflict = 0;
  state.transactions = [];
});

describe("updateUser", () => {
  it("runs in a SERIALIZABLE transaction", async () => {
    await updateUser(SUPER, "ad1", { disabled: true }, "ip");
    expect(state.transactions[0]).toEqual({ isolationLevel: "Serializable" });
  });

  it("disabling revokes all of the target's sessions and is audited", async () => {
    const result = await updateUser(SUPER, "ad1", { disabled: true }, "ip");
    expect(result.disabledAt).toBeInstanceOf(Date);
    expect(state.sessionsRevokedFor).toEqual(["ad1"]);
    expect(state.audits).toEqual([expect.objectContaining({ action: "USER_DISABLED", targetUserId: "ad1" })]);
  });

  it("a role change revokes sessions and records from/to", async () => {
    await updateUser(SUPER, "ad1", { role: "SUPER_ADMIN" }, "ip");
    expect(state.users.get("ad1")?.role).toBe("SUPER_ADMIN");
    expect(state.sessionsRevokedFor).toEqual(["ad1"]);
    expect(state.audits[0]).toMatchObject({ action: "ROLE_CHANGED", metadata: { from: "ADMIN", to: "SUPER_ADMIN" } });
  });

  it("enabling clears lockout state", async () => {
    state.users.set("pl1", { ...row("pl1", "PLAYER", true), lockedUntil: new Date(Date.now() + 60_000) });
    const result = await updateUser(SUPER, "pl1", { disabled: false }, "ip");
    expect(result.disabledAt).toBeNull();
    expect(result.lockedUntil).toBeNull();
  });

  it("refuses to remove the last active super admin, changing nothing", async () => {
    // Leave sa1 as the only active super admin.
    state.users.set("sa2", row("sa2", "SUPER_ADMIN", true));

    const other = { id: "sa9", role: "SUPER_ADMIN" as const };
    await expect(updateUser(other, "sa1", { role: "ADMIN" }, "ip")).rejects.toMatchObject({
      status: 409,
      code: "CONFLICT",
    });
    expect(state.users.get("sa1")?.role).toBe("SUPER_ADMIN");
    expect(state.sessionsRevokedFor).toEqual([]);
    expect(state.audits).toEqual([]);
  });

  it("404 for an unknown user", async () => {
    await expect(updateUser(SUPER, "nope", { disabled: true }, "ip")).rejects.toMatchObject({ status: 404 });
  });

  it("retries serialization conflicts, then gives up with 409", async () => {
    state.failNextWithConflict = 2;
    await expect(updateUser(SUPER, "ad1", { disabled: true }, "ip")).resolves.toBeDefined();
    expect(state.transactions).toHaveLength(3);

    state.failNextWithConflict = 3;
    state.transactions = [];
    await expect(updateUser(SUPER, "ad1", { disabled: false }, "ip")).rejects.toMatchObject({ status: 409 });
    expect(state.transactions).toHaveLength(3);
  });
});
