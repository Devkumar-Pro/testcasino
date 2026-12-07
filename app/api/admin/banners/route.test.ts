/** @jest-environment node */
import { NextRequest } from "next/server";
import { createAccessToken } from "@/lib/auth/access-token";
import { COOKIE_NAMES, CSRF_HEADER } from "@/lib/auth/config";
import type { AppRole } from "@/lib/auth/roles";

/** Exercises the REAL DAL, role guards, CSRF and upload validation; only cookies and the DB are faked. */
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

const createBanner = jest.fn();
const listBannersForAdmin = jest.fn();
const updateBanner = jest.fn();
const deleteBanner = jest.fn();
jest.mock("@/lib/banners/banners", () => ({
  createBanner: (...a: unknown[]) => createBanner(...a),
  listBannersForAdmin: (...a: unknown[]) => listBannersForAdmin(...a),
  updateBanner: (...a: unknown[]) => updateBanner(...a),
  deleteBanner: (...a: unknown[]) => deleteBanner(...a),
}));

import { GET, POST } from "@/app/api/admin/banners/route";
import { DELETE, PATCH } from "@/app/api/admin/banners/[id]/route";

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

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const SVG = new TextEncoder().encode("<svg><script>alert(1)</script></svg>");

function bannerForm(fields: Record<string, string>, files: Record<string, Uint8Array> = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  for (const [k, bytes] of Object.entries(files)) {
    form.append(k, new File([new Uint8Array(bytes)], `${k}.png`, { type: "image/png" }));
  }
  return form;
}

const CSRF = "csrf-x";
const BANNER_ID = "6f0c1f9e-3b8a-4c39-9a51-2f7b4c1d0e11";
const writeReq = (method: string, path: string, form: FormData, csrf = CSRF) =>
  new NextRequest(`http://localhost:3000${path}`, {
    method,
    headers: {
      origin: "http://localhost:3000",
      [CSRF_HEADER]: csrf,
      cookie: `${COOKIE_NAMES.csrf}=${CSRF}`,
      "x-forwarded-for": "203.0.113.5",
    },
    body: form,
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const validCreate = () =>
  bannerForm({ title: "Welcome", audience: "SIGNED_OUT" }, { desktopImage: PNG, mobileImage: JPEG });

beforeEach(() => {
  [createBanner, updateBanner, deleteBanner].forEach((m) => m.mockReset());
  listBannersForAdmin.mockReset().mockResolvedValue([]);
  accessCookie = undefined;
  dbUser = null;
});

describe("POST /api/admin/banners", () => {
  it("401 when signed out, 403 for players", async () => {
    expect((await POST(writeReq("POST", "/api/admin/banners", validCreate()), undefined)).status).toBe(401);
    await signInAs("PLAYER");
    expect((await POST(writeReq("POST", "/api/admin/banners", validCreate()), undefined)).status).toBe(403);
    expect(createBanner).not.toHaveBeenCalled();
  });

  it("403 without a valid CSRF token", async () => {
    await signInAs("ADMIN");
    const res = await POST(writeReq("POST", "/api/admin/banners", validCreate(), "wrong"), undefined);
    await expect(res.json()).resolves.toMatchObject({ error: { code: "CSRF_FAILED" } });
    expect(createBanner).not.toHaveBeenCalled();
  });

  it("201 for an admin, with sniffed image types", async () => {
    await signInAs("ADMIN");
    createBanner.mockResolvedValue({ id: BANNER_ID });
    const res = await POST(writeReq("POST", "/api/admin/banners", validCreate()), undefined);

    expect(res.status).toBe(201);
    expect(createBanner).toHaveBeenCalledWith(
      expect.objectContaining({ id: "ADMIN-id", role: "ADMIN" }),
      expect.objectContaining({ title: "Welcome", audience: "SIGNED_OUT", isActive: true }),
      {
        desktop: expect.objectContaining({ mimeType: "image/png" }),
        mobile: expect.objectContaining({ mimeType: "image/jpeg" }),
      },
      "203.0.113.5",
    );
  });

  it("400 when an image is missing or isn't a real image", async () => {
    await signInAs("SUPER_ADMIN");
    const missing = bannerForm({ title: "A" }, { desktopImage: PNG });
    const res = await POST(writeReq("POST", "/api/admin/banners", missing), undefined);
    await expect(res.json()).resolves.toMatchObject({
      error: { code: "VALIDATION_ERROR", details: [{ path: "mobileImage" }] },
    });

    const svg = bannerForm({ title: "A" }, { desktopImage: SVG, mobileImage: PNG });
    expect((await POST(writeReq("POST", "/api/admin/banners", svg), undefined)).status).toBe(400);
    expect(createBanner).not.toHaveBeenCalled();
  });

  it("400 for an unsafe CTA link", async () => {
    await signInAs("ADMIN");
    const form = bannerForm(
      { title: "A", ctaLabel: "Go", ctaUrl: "javascript:alert(1)" },
      { desktopImage: PNG, mobileImage: PNG },
    );
    expect((await POST(writeReq("POST", "/api/admin/banners", form), undefined)).status).toBe(400);
    expect(createBanner).not.toHaveBeenCalled();
  });
});

describe("GET /api/admin/banners", () => {
  it("403 for players, 200 for staff", async () => {
    await signInAs("PLAYER");
    expect((await GET(new NextRequest("http://localhost:3000/api/admin/banners"), undefined)).status).toBe(403);
    await signInAs("ADMIN");
    expect((await GET(new NextRequest("http://localhost:3000/api/admin/banners"), undefined)).status).toBe(200);
  });
});

describe("PATCH/DELETE /api/admin/banners/:id", () => {
  it("403 for players", async () => {
    await signInAs("PLAYER");
    const patch = writeReq("PATCH", `/api/admin/banners/${BANNER_ID}`, bannerForm({ isActive: "false" }));
    expect((await PATCH(patch, ctx(BANNER_ID))).status).toBe(403);
    const del = writeReq("DELETE", `/api/admin/banners/${BANNER_ID}`, new FormData());
    expect((await DELETE(del, ctx(BANNER_ID))).status).toBe(403);
    expect(updateBanner).not.toHaveBeenCalled();
    expect(deleteBanner).not.toHaveBeenCalled();
  });

  it("updates only the fields sent", async () => {
    await signInAs("ADMIN");
    updateBanner.mockResolvedValue({ id: BANNER_ID });
    const res = await PATCH(
      writeReq("PATCH", `/api/admin/banners/${BANNER_ID}`, bannerForm({ isActive: "false" })),
      ctx(BANNER_ID),
    );
    expect(res.status).toBe(200);
    expect(updateBanner).toHaveBeenCalledWith(
      expect.objectContaining({ id: "ADMIN-id" }),
      BANNER_ID,
      { isActive: false },
      { desktop: undefined, mobile: undefined },
      "203.0.113.5",
    );
  });

  it("400 for an empty update, 404 for a malformed id", async () => {
    await signInAs("ADMIN");
    const empty = await PATCH(writeReq("PATCH", `/api/admin/banners/${BANNER_ID}`, new FormData()), ctx(BANNER_ID));
    expect(empty.status).toBe(400);
    const bad = await DELETE(writeReq("DELETE", "/api/admin/banners/nope", new FormData()), ctx("nope"));
    expect(bad.status).toBe(404);
  });

  it("deletes for staff", async () => {
    await signInAs("SUPER_ADMIN");
    const res = await DELETE(writeReq("DELETE", `/api/admin/banners/${BANNER_ID}`, new FormData()), ctx(BANNER_ID));
    expect(res.status).toBe(200);
    expect(deleteBanner).toHaveBeenCalledWith(expect.objectContaining({ id: "SUPER_ADMIN-id" }), BANNER_ID, "203.0.113.5");
  });
});
