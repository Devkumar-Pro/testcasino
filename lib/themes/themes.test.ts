/** @jest-environment node */
import { Prisma } from "@/lib/generated/prisma/client";
import { DEFAULT_THEME_ID, LIGHT_THEME_ID } from "@/lib/themes/constants";

type Row = {
  id: string;
  name: string;
  background: string;
  foreground: string;
  accent: string;
  isBuiltIn: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const CUSTOM_ID = "6f0c1f9e-3b8a-4c39-9a51-2f7b4c1d0e11";
const row = (id: string, extra: Partial<Row>): Row => ({
  id,
  name: id,
  background: "#09090b",
  foreground: "#fafafa",
  accent: "#059669",
  isBuiltIn: false,
  isActive: false,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  ...extra,
});

const state = {
  themes: new Map<string, Row>(),
  audits: [] as { action: string; metadata?: unknown }[],
  transactions: [] as unknown[],
  failNextWithConflict: 0,
  failFindWith: null as Error | null,
};

const tx = {
  theme: {
    findUnique: async ({ where }: { where: { id: string } }) => state.themes.get(where.id) ?? null,
    findMany: async ({ where }: { where: { isActive: boolean; id: { not: string } } }) =>
      [...state.themes.values()].filter((t) => t.isActive === where.isActive && t.id !== where.id.not),
    findFirst: async () => {
      if (state.failFindWith) throw state.failFindWith;
      return [...state.themes.values()].find((t) => t.isActive) ?? null;
    },
    count: async () => [...state.themes.values()].filter((t) => !t.isBuiltIn).length,
    create: async ({ data }: { data: Partial<Row> }) => {
      if ([...state.themes.values()].some((t) => t.name === data.name)) {
        throw new Prisma.PrismaClientKnownRequestError("unique", { code: "P2002", clientVersion: "test" });
      }
      const created = row("new-id", data);
      state.themes.set(created.id, created);
      return created;
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<Row> }) => {
      const next = { ...state.themes.get(where.id)!, ...data };
      state.themes.set(where.id, next);
      return next;
    },
    updateMany: async ({ where, data }: { where: { id: { not: string } }; data: Partial<Row> }) => {
      for (const t of state.themes.values()) {
        if (t.isActive && t.id !== where.id.not) state.themes.set(t.id, { ...t, ...data });
      }
      return { count: 1 };
    },
    delete: async ({ where }: { where: { id: string } }) => state.themes.delete(where.id),
  },
  auditLog: {
    create: async ({ data }: { data: { action: string; metadata?: unknown } }) => {
      state.audits.push(data);
      return {};
    },
  },
};

jest.mock("@/lib/db", () => ({
  getDb: () => ({
    theme: tx.theme,
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>, options?: unknown) => {
      state.transactions.push(options);
      if (state.failNextWithConflict > 0) {
        state.failNextWithConflict--;
        throw new Prisma.PrismaClientKnownRequestError("conflict", { code: "P2034", clientVersion: "test" });
      }
      return fn(tx);
    },
  }),
}));

import {
  activateTheme,
  createTheme,
  deleteTheme,
  getPlayerThemeCssOrNull,
  updateTheme,
} from "@/lib/themes/themes";

const actor = { id: "admin-1", role: "ADMIN" as const };
const input = { name: "Ocean", background: "#0f172a", foreground: "#f8fafc", accent: "#2563eb" };

beforeEach(() => {
  state.themes = new Map([
    [DEFAULT_THEME_ID, row(DEFAULT_THEME_ID, { name: "Dark", isBuiltIn: true, isActive: true })],
    [LIGHT_THEME_ID, row(LIGHT_THEME_ID, { name: "Light", isBuiltIn: true, background: "#ffffff", foreground: "#09090b", accent: "#047857" })],
    [CUSTOM_ID, row(CUSTOM_ID, { name: "Custom" })],
  ]);
  state.audits = [];
  state.transactions = [];
  state.failNextWithConflict = 0;
  state.failFindWith = null;
});

describe("createTheme", () => {
  it("creates an inactive theme and audits it", async () => {
    const theme = await createTheme(actor, input, "ip");
    expect(theme).toMatchObject({ name: "Ocean", isActive: false, isBuiltIn: false });
    expect(state.audits).toEqual([expect.objectContaining({ action: "THEME_CREATED" })]);
  });

  it("409 with a name field error for a duplicate name", async () => {
    await expect(createTheme(actor, { ...input, name: "Custom" }, "ip")).rejects.toMatchObject({
      status: 409,
      details: [{ path: "name" }],
    });
  });
});

describe("updateTheme / deleteTheme", () => {
  it("refuses to change or delete built-in themes", async () => {
    await expect(updateTheme(actor, LIGHT_THEME_ID, input, "ip")).rejects.toMatchObject({ status: 409 });
    await expect(deleteTheme(actor, DEFAULT_THEME_ID, "ip")).rejects.toMatchObject({ status: 409 });
    expect(state.themes.get(LIGHT_THEME_ID)?.name).toBe("Light");
    expect(state.audits).toEqual([]);
  });

  it("refuses to delete the active theme", async () => {
    state.themes.set(CUSTOM_ID, { ...state.themes.get(CUSTOM_ID)!, isActive: true });
    await expect(deleteTheme(actor, CUSTOM_ID, "ip")).rejects.toMatchObject({ status: 409 });
    expect(state.themes.has(CUSTOM_ID)).toBe(true);
  });

  it("updates and deletes custom themes, with audit rows", async () => {
    await expect(updateTheme(actor, CUSTOM_ID, input, "ip")).resolves.toMatchObject({ name: "Ocean" });
    await deleteTheme(actor, CUSTOM_ID, "ip");
    expect(state.themes.has(CUSTOM_ID)).toBe(false);
    expect(state.audits.map((a) => a.action)).toEqual(["THEME_UPDATED", "THEME_DELETED"]);
  });

  it("404 for unknown ids", async () => {
    await expect(deleteTheme(actor, "00000000-0000-4000-8000-0000000000ff", "ip")).rejects.toMatchObject({ status: 404 });
  });
});

describe("activateTheme", () => {
  it("leaves exactly one active theme, in a SERIALIZABLE transaction", async () => {
    await activateTheme(actor, LIGHT_THEME_ID, "ip");
    const active = [...state.themes.values()].filter((t) => t.isActive).map((t) => t.id);
    expect(active).toEqual([LIGHT_THEME_ID]);
    expect(state.transactions).toEqual([{ isolationLevel: "Serializable" }]);
    expect(state.audits).toEqual([
      expect.objectContaining({ action: "THEME_ACTIVATED", metadata: expect.objectContaining({ previousThemeIds: [DEFAULT_THEME_ID] }) }),
    ]);
  });

  it("is a no-op (no audit) when already the only active theme", async () => {
    await activateTheme(actor, DEFAULT_THEME_ID, "ip");
    expect(state.audits).toEqual([]);
  });

  it("retries serialization conflicts, then reports 409", async () => {
    state.failNextWithConflict = 1;
    await activateTheme(actor, LIGHT_THEME_ID, "ip");
    expect(state.themes.get(LIGHT_THEME_ID)?.isActive).toBe(true);

    state.failNextWithConflict = 3;
    await expect(activateTheme(actor, CUSTOM_ID, "ip")).rejects.toMatchObject({ status: 409 });
  });
});

describe("getPlayerThemeCssOrNull", () => {
  it("emits nothing for the default theme and a stylesheet for others", async () => {
    await expect(getPlayerThemeCssOrNull()).resolves.toBeNull();
    await activateTheme(actor, LIGHT_THEME_ID, "ip");
    await expect(getPlayerThemeCssOrNull()).resolves.toContain("--theme-bg:#ffffff;");
  });

  it("falls back to the default look when the DB fails or a stored value is invalid", async () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    state.failFindWith = new Error("db down");
    await expect(getPlayerThemeCssOrNull()).resolves.toBeNull();
    spy.mockRestore();

    state.failFindWith = null;
    state.themes.set(CUSTOM_ID, { ...state.themes.get(CUSTOM_ID)!, isActive: true, accent: "red;}*{x:y" });
    state.themes.set(DEFAULT_THEME_ID, { ...state.themes.get(DEFAULT_THEME_ID)!, isActive: false });
    await expect(getPlayerThemeCssOrNull()).resolves.toBeNull();
  });
});
