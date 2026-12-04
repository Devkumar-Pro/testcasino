/** @jest-environment node */
import { NextRequest } from "next/server";
import { apiRoute } from "@/lib/http/route";
import { AppError } from "@/lib/http/errors";
import { ok } from "@/lib/http/response";

const get = () => new NextRequest("http://localhost:3000/api/x");
const crossSitePost = () =>
  new NextRequest("http://localhost:3000/api/x", {
    method: "POST",
    headers: { origin: "https://evil.example" },
  });

describe("apiRoute", () => {
  it("passes through successful responses with no-store", async () => {
    const res = await apiRoute(async () => ok({ a: 1 }))(get(), undefined);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    await expect(res.json()).resolves.toEqual({ success: true, data: { a: 1 } });
  });

  it("maps AppError to its status and code", async () => {
    const res = await apiRoute(async () => {
      throw new AppError(409, "EMAIL_TAKEN", "taken");
    })(get(), undefined);
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toMatchObject({ success: false, error: { code: "EMAIL_TAKEN" } });
  });

  it("hides internal errors behind a generic 500", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const res = await apiRoute(async () => {
      throw new Error("connect ECONNREFUSED db.internal:5432 password=hunter2");
    })(get(), undefined);
    const body = await res.text();
    expect(res.status).toBe(500);
    expect(body).not.toContain("hunter2");
    expect(body).not.toContain("db.internal");
  });

  it("enforces CSRF on POST before running the handler", async () => {
    const handler = jest.fn(async () => ok({}));
    const res = await apiRoute(handler)(crossSitePost(), undefined);
    expect(res.status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });

  it("skips CSRF only when explicitly disabled", async () => {
    const res = await apiRoute(async () => ok({}), { csrf: false })(crossSitePost(), undefined);
    expect(res.status).toBe(200);
  });
});
