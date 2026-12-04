/** @jest-environment node */
import { NextRequest } from "next/server";
import { COOKIE_NAMES, CSRF_HEADER } from "@/lib/auth/config";
import { AppError } from "@/lib/http/errors";

const rotateRefreshToken = jest.fn();
jest.mock("@/lib/auth/session", () => ({
  rotateRefreshToken: (...args: unknown[]) => rotateRefreshToken(...args),
}));

import { POST } from "@/app/api/auth/refresh/route";

const CSRF = "csrf-test-token";

function refreshRequest({ refresh, ip = "198.51.100.1" }: { refresh?: string; ip?: string } = {}) {
  const cookies = [`${COOKIE_NAMES.csrf}=${CSRF}`];
  if (refresh) cookies.push(`${COOKIE_NAMES.refresh}=${refresh}`);
  return new NextRequest("http://localhost:3000/api/auth/refresh", {
    method: "POST",
    headers: {
      origin: "http://localhost:3000",
      [CSRF_HEADER]: CSRF,
      cookie: cookies.join("; "),
      "x-forwarded-for": ip,
    },
  });
}

const setCookies = (res: Response) => res.headers.getSetCookie().join("\n");

describe("POST /api/auth/refresh", () => {
  beforeEach(() => rotateRefreshToken.mockReset());

  it("401 and clears cookies when there is no refresh cookie", async () => {
    const res = await POST(refreshRequest(), undefined);
    expect(res.status).toBe(401);
    expect(setCookies(res)).toContain(`${COOKIE_NAMES.access}=;`);
    expect(setCookies(res)).toContain(`${COOKIE_NAMES.refresh}=;`);
    expect(rotateRefreshToken).not.toHaveBeenCalled();
  });

  it("401 and clears cookies when the token was reused or revoked", async () => {
    rotateRefreshToken.mockRejectedValue(new AppError(401, "UNAUTHORIZED", "Session revoked"));
    const res = await POST(refreshRequest({ refresh: "old-token", ip: "198.51.100.2" }), undefined);
    expect(res.status).toBe(401);
    expect(setCookies(res)).toContain(`${COOKIE_NAMES.refresh}=;`);
  });

  it("sets new HttpOnly, SameSite=Strict cookies on success; tokens never in the body", async () => {
    rotateRefreshToken.mockResolvedValue({
      tokens: { accessToken: "new-access", refreshToken: "new-refresh" },
      user: { id: "u1", email: "a@b.co", role: "PLAYER", createdAt: new Date(0) },
    });
    const res = await POST(refreshRequest({ refresh: "good", ip: "198.51.100.3" }), undefined);
    const cookies = setCookies(res);
    const body = await res.text();

    expect(res.status).toBe(200);
    expect(cookies).toMatch(new RegExp(`${COOKIE_NAMES.access}=new-access;.*HttpOnly`, "i"));
    expect(cookies).toMatch(/SameSite=strict/i);
    expect(cookies).toMatch(new RegExp(`${COOKIE_NAMES.refresh}=new-refresh;.*Path=/api/auth`, "i"));
    expect(body).not.toContain("new-access");
    expect(body).not.toContain("new-refresh");
  });

  it("rejects a request without the CSRF header", async () => {
    const req = new NextRequest("http://localhost:3000/api/auth/refresh", {
      method: "POST",
      headers: { origin: "http://localhost:3000", cookie: `${COOKIE_NAMES.refresh}=t` },
    });
    const res = await POST(req, undefined);
    expect(res.status).toBe(403);
    expect(rotateRefreshToken).not.toHaveBeenCalled();
  });

  it("rate limits per IP", async () => {
    let last: Response | undefined;
    for (let i = 0; i < 31; i++) last = await POST(refreshRequest({ ip: "198.51.100.99" }), undefined);
    expect(last?.status).toBe(429);
    expect(last?.headers.get("retry-after")).toBeTruthy();
  });
});
