/** @jest-environment node */
import { NextRequest } from "next/server";
import { createAccessToken } from "@/lib/auth/access-token";
import { COOKIE_NAMES, CSRF_HEADER } from "@/lib/auth/config";
import type { AppRole } from "@/lib/auth/roles";

/** Exercises the REAL DAL, role guards, CSRF and body validation; only cookies and the DB are faked. */
let accessCookie: string | undefined;
jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === COOKIE_NAMES.access && accessCookie ? { value: accessCookie } : undefined,
  }),
}));

type FakeUser = {
  id: string;
  email: string;
  role: AppRole;
  createdAt: Date;
  mustChangePassword: boolean;
  disabledAt: Date | null;
};
let dbUser: FakeUser | null = null;
jest.mock("@/lib/db", () => ({
  getDb: () => ({
    session: {
      findUnique: async () =>
        dbUser && { revokedAt: null, expiresAt: new Date(Date.now() + 60_000), user: dbUser },
    },
  }),
}));

const listThemesForAdmin = jest.fn();
const createTheme = jest.fn();
const updateTheme = jest.fn();
const deleteTheme = jest.fn();
const activateTheme = jest.fn();
jest.mock("@/lib/themes/themes", () => ({
  listThemesForAdmin: (...a: unknown[]) => listThemesForAdmin(...a),
  createTheme: (...a: unknown[]) => createTheme(...a),
  updateTheme: (...a: unknown[]) => updateTheme(...a),
  deleteTheme: (...a: unknown[]) => deleteTheme(...a),
  activateTheme: (...a: unknown[]) => activateTheme(...a),
}));

import { GET, POST } from "@/app/api/admin/themes/route";
import { DELETE, PATCH } from "@/app/api/admin/themes/[id]/route";
import { POST as ACTIVATE } from "@/app/api/admin/themes/[id]/activate/route";

async function signInAs(role: AppRole) {
  dbUser = {
    id: `${role}-id`,
    email: `${role.toLowerCase()}@x.co`,
    role,
    createdAt: new Date(0),
    mustChangePassword: false,
    disabledAt: null,
  };
  accessCookie = await createAccessToken({ sub: dbUser.id, sid: "sid-1", role: "PLAYER" });
}

const CSRF = "csrf-x";
const THEME_ID = "6f0c1f9e-3b8a-4c39-9a51-2f7b4c1d0e11";
const VALID = { name: "Ocean", background: "#0F172A", foreground: "#f8fafc", accent: "#2563eb" };

const writeReq = (method: string, path: string, body?: unknown, csrf = CSRF) =>
  new NextRequest(`http://localhost:3000${path}`, {
    method,
    headers: {
      origin: "http://localhost:3000",
      "content-type": "application/json",
      [CSRF_HEADER]: csrf,
      cookie: `${COOKIE_NAMES.csrf}=${CSRF}`,
      "x-forwarded-for": "203.0.113.5",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  [createTheme, updateTheme, deleteTheme, activateTheme].forEach((m) => m.mockReset().mockResolvedValue({ id: THEME_ID }));
  listThemesForAdmin.mockReset().mockResolvedValue([]);
  accessCookie = undefined;
  dbUser = null;
});

describe("GET /api/admin/themes", () => {
  it("401 signed out, 403 for players, 200 for staff", async () => {
    const get = () => GET(new NextRequest("http://localhost:3000/api/admin/themes"), undefined);
    expect((await get()).status).toBe(401);
    await signInAs("PLAYER");
    expect((await get()).status).toBe(403);
    await signInAs("ADMIN");
    expect((await get()).status).toBe(200);
  });
});

describe("POST /api/admin/themes", () => {
  it("403 for players and without a valid CSRF token", async () => {
    await signInAs("PLAYER");
    expect((await POST(writeReq("POST", "/api/admin/themes", VALID), undefined)).status).toBe(403);

    await signInAs("ADMIN");
    const res = await POST(writeReq("POST", "/api/admin/themes", VALID, "wrong"), undefined);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "CSRF_FAILED" } });
    expect(createTheme).not.toHaveBeenCalled();
  });

  it("201 for staff, with normalized colors", async () => {
    await signInAs("ADMIN");
    const res = await POST(writeReq("POST", "/api/admin/themes", VALID), undefined);
    expect(res.status).toBe(201);
    expect(createTheme).toHaveBeenCalledWith(
      expect.objectContaining({ id: "ADMIN-id", role: "ADMIN" }),
      { ...VALID, background: "#0f172a" },
      "203.0.113.5",
    );
  });

  it("400 for invalid colors and unreadable themes", async () => {
    await signInAs("SUPER_ADMIN");
    const injection = await POST(
      writeReq("POST", "/api/admin/themes", { ...VALID, accent: "#000;}body{display:none" }),
      undefined,
    );
    await expect(injection.json()).resolves.toMatchObject({
      error: { code: "VALIDATION_ERROR", details: [{ path: "accent" }] },
    });
    const unreadable = await POST(
      writeReq("POST", "/api/admin/themes", { ...VALID, foreground: "#1e293b" }),
      undefined,
    );
    expect(unreadable.status).toBe(400);
    expect(createTheme).not.toHaveBeenCalled();
  });
});

describe("PATCH/DELETE /api/admin/themes/:id and activate", () => {
  it("403 for players", async () => {
    await signInAs("PLAYER");
    const path = `/api/admin/themes/${THEME_ID}`;
    expect((await PATCH(writeReq("PATCH", path, VALID), ctx(THEME_ID))).status).toBe(403);
    expect((await DELETE(writeReq("DELETE", path), ctx(THEME_ID))).status).toBe(403);
    expect((await ACTIVATE(writeReq("POST", `${path}/activate`), ctx(THEME_ID))).status).toBe(403);
    expect(updateTheme).not.toHaveBeenCalled();
    expect(deleteTheme).not.toHaveBeenCalled();
    expect(activateTheme).not.toHaveBeenCalled();
  });

  it("activate requires CSRF", async () => {
    await signInAs("ADMIN");
    const res = await ACTIVATE(writeReq("POST", `/api/admin/themes/${THEME_ID}/activate`, undefined, "wrong"), ctx(THEME_ID));
    expect(res.status).toBe(403);
    expect(activateTheme).not.toHaveBeenCalled();
  });

  it("updates, activates and deletes for staff", async () => {
    await signInAs("ADMIN");
    const path = `/api/admin/themes/${THEME_ID}`;
    expect((await PATCH(writeReq("PATCH", path, VALID), ctx(THEME_ID))).status).toBe(200);
    expect(updateTheme).toHaveBeenCalledWith(expect.objectContaining({ id: "ADMIN-id" }), THEME_ID, expect.objectContaining({ name: "Ocean" }), "203.0.113.5");
    expect((await ACTIVATE(writeReq("POST", `${path}/activate`), ctx(THEME_ID))).status).toBe(200);
    expect(activateTheme).toHaveBeenCalledWith(expect.objectContaining({ id: "ADMIN-id" }), THEME_ID, "203.0.113.5");
    expect((await DELETE(writeReq("DELETE", path), ctx(THEME_ID))).status).toBe(200);
    expect(deleteTheme).toHaveBeenCalledWith(expect.objectContaining({ id: "ADMIN-id" }), THEME_ID, "203.0.113.5");
  });

  it("404 for a malformed id", async () => {
    await signInAs("ADMIN");
    expect((await DELETE(writeReq("DELETE", "/api/admin/themes/nope"), ctx("nope"))).status).toBe(404);
    expect(deleteTheme).not.toHaveBeenCalled();
  });
});
