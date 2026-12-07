/** @jest-environment node */
import { NextRequest } from "next/server";

const getCurrentUser = jest.fn();
jest.mock("@/lib/auth/dal", () => ({
  getCurrentUserOrNull: () => getCurrentUser(),
  isStaff: (role: string) => role === "ADMIN" || role === "SUPER_ADMIN",
}));

const getBannerImage = jest.fn();
jest.mock("@/lib/banners/banners", () => ({
  getBannerImage: (...a: unknown[]) => getBannerImage(...a),
}));

import { GET } from "@/app/api/banners/images/[id]/route";

const ID = "6f0c1f9e-3b8a-4c39-9a51-2f7b4c1d0e11";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const get = (id = ID) =>
  GET(new NextRequest(`http://localhost:3000/api/banners/images/${id}`), { params: Promise.resolve({ id }) });

beforeEach(() => {
  getCurrentUser.mockReset().mockResolvedValue(null);
  getBannerImage.mockReset();
});

describe("GET /api/banners/images/:id", () => {
  it("serves images of active banners to anyone, cacheable", async () => {
    getBannerImage.mockResolvedValue({ mimeType: "image/png", data: PNG, isPublic: true });
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toContain("public");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG);
    expect(getCurrentUser).not.toHaveBeenCalled();
  });

  it("hides images of inactive banners from visitors and players (404)", async () => {
    getBannerImage.mockResolvedValue({ mimeType: "image/png", data: PNG, isPublic: false });
    expect((await get()).status).toBe(404);
    getCurrentUser.mockResolvedValue({ id: "p", role: "PLAYER" });
    expect((await get()).status).toBe(404);
  });

  it("lets staff preview inactive banners, never cached", async () => {
    getBannerImage.mockResolvedValue({ mimeType: "image/png", data: PNG, isPublic: false });
    getCurrentUser.mockResolvedValue({ id: "a", role: "ADMIN" });
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("404 for unknown or malformed ids", async () => {
    getBannerImage.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
    expect((await get("../../etc")).status).toBe(404);
  });
});
