/** @jest-environment node */
import { NextRequest } from "next/server";
import { createAccessToken } from "@/lib/auth/access-token";
import { COOKIE_NAMES, CSRF_HEADER } from "@/lib/auth/config";
import type { AppRole } from "@/lib/auth/roles";

/**
 * Exercises the REAL DAL and role guards: only the cookie jar and the DB are faked.
 */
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
let sessionRevoked = false;
jest.mock("@/lib/db", () => ({
  getDb: () => ({
    session: {
      findUnique: async () =>
        dbUser && {
          revokedAt: sessionRevoked ? new Date() : null,
          expiresAt: new Date(Date.now() + 60_000),
          user: dbUser,
        },
    },
  }),
}));

const createStaff = jest.fn();
const listUsers = jest.fn();
jest.mock("@/lib/admin/users", () => ({
  createStaff: (...a: unknown[]) => createStaff(...a),
  listUsers: (...a: unknown[]) => listUsers(...a),
}));

import { GET, POST } from "@/app/api/admin/users/route";

async function signInAs(role: AppRole, extra: Partial<FakeUser> = {}) {
  dbUser = {
    id: `${role}-id`,
    email: `${role.toLowerCase()}@x.co`,
    role,
    createdAt: new Date(0),
    mustChangePassword: false,
    disabledAt: null,
    ...extra,
  };
  // Token claims say PLAYER on purpose: the role must come from the DB, not the token.
  accessCookie = await createAccessToken({ sub: dbUser.id, sid: "sid-1", role: "PLAYER" });
}

const CSRF = "csrf-x";
const post = (body: unknown) =>
  new NextRequest("http://localhost:3000/api/admin/users", {
    method: "POST",
    headers: {
      origin: "http://localhost:3000",
      [CSRF_HEADER]: CSRF,
      cookie: `${COOKIE_NAMES.csrf}=${CSRF}`,
      "content-type": "application/json",
      "x-forwarded-for": "203.0.113.5",
    },
    body: JSON.stringify(body),
  });
const get = (qs = "") => new NextRequest(`http://localhost:3000/api/admin/users${qs}`);

beforeEach(() => {
  createStaff.mockReset();
  listUsers.mockReset().mockResolvedValue({ users: [], nextCursor: null });
  accessCookie = undefined;
  dbUser = null;
  sessionRevoked = false;
});

describe("POST /api/admin/users (create staff)", () => {
  it("401 when signed out", async () => {
    const res = await POST(post({ email: "new@x.co", role: "ADMIN" }), undefined);
    expect(res.status).toBe(401);
    expect(createStaff).not.toHaveBeenCalled();
  });

  it.each(["PLAYER", "ADMIN"] as const)("403 for %s", async (role) => {
    await signInAs(role);
    const res = await POST(post({ email: "new@x.co", role: "ADMIN" }), undefined);
    expect(res.status).toBe(403);
    expect(createStaff).not.toHaveBeenCalled();
  });

  it("403 for a super admin who still has a temporary password", async () => {
    await signInAs("SUPER_ADMIN", { mustChangePassword: true });
    const res = await POST(post({ email: "new@x.co", role: "ADMIN" }), undefined);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "PASSWORD_CHANGE_REQUIRED" } });
    expect(createStaff).not.toHaveBeenCalled();
  });

  it("401 for a disabled super admin and for a revoked session", async () => {
    await signInAs("SUPER_ADMIN", { disabledAt: new Date() });
    expect((await POST(post({ email: "a@x.co", role: "ADMIN" }), undefined)).status).toBe(401);

    await signInAs("SUPER_ADMIN");
    sessionRevoked = true;
    expect((await POST(post({ email: "a@x.co", role: "ADMIN" }), undefined)).status).toBe(401);
    expect(createStaff).not.toHaveBeenCalled();
  });

  it("rejects creating a PLAYER or unknown role through the admin endpoint", async () => {
    await signInAs("SUPER_ADMIN");
    const res = await POST(post({ email: "new@x.co", role: "PLAYER" }), undefined);
    expect(res.status).toBe(400);
    expect(createStaff).not.toHaveBeenCalled();
  });

  it("201 for a super admin; response is no-store", async () => {
    await signInAs("SUPER_ADMIN");
    createStaff.mockResolvedValue({ user: { id: "n1" }, temporaryPassword: "tmp" });
    const res = await POST(post({ email: "New@X.co", role: "ADMIN" }), undefined);
    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(createStaff).toHaveBeenCalledWith(
      expect.objectContaining({ id: "SUPER_ADMIN-id", role: "SUPER_ADMIN" }),
      { email: "new@x.co", role: "ADMIN" },
      "203.0.113.5",
    );
  });
});

describe("GET /api/admin/users", () => {
  it("403 for players, 200 for admins", async () => {
    await signInAs("PLAYER");
    expect((await GET(get(), undefined)).status).toBe(403);

    await signInAs("ADMIN");
    expect((await GET(get(), undefined)).status).toBe(200);
  });

  it("validates query params", async () => {
    await signInAs("ADMIN");
    expect((await GET(get("?limit=999"), undefined)).status).toBe(400);
    expect((await GET(get("?role=ROOT"), undefined)).status).toBe(400);
    expect((await GET(get("?cursor=not-a-uuid"), undefined)).status).toBe(400);
    expect(listUsers).not.toHaveBeenCalled();
  });
});
