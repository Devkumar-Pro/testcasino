/** @jest-environment node */
import { NextRequest } from "next/server";
import { assertCsrf } from "@/lib/auth/csrf";
import { COOKIE_NAMES, CSRF_HEADER } from "@/lib/auth/config";

const TOKEN = "csrf-token-value-abc";

function post(headers: Record<string, string>, cookieToken: string | null = TOKEN) {
  const h = new Headers(headers);
  if (cookieToken) h.set("cookie", `${COOKIE_NAMES.csrf}=${cookieToken}`);
  return new NextRequest("http://localhost:3000/api/auth/login", { method: "POST", headers: h });
}

const expectCsrfFailure = (fn: () => void) =>
  expect(fn).toThrow(expect.objectContaining({ status: 403, code: "CSRF_FAILED" }));

describe("assertCsrf", () => {
  it("accepts same origin + matching token", () => {
    expect(() =>
      assertCsrf(post({ origin: "http://localhost:3000", [CSRF_HEADER]: TOKEN })),
    ).not.toThrow();
  });

  it("accepts a missing Origin when Sec-Fetch-Site is same-origin", () => {
    expect(() =>
      assertCsrf(post({ "sec-fetch-site": "same-origin", [CSRF_HEADER]: TOKEN })),
    ).not.toThrow();
  });

  it("rejects a foreign origin even with a valid token", () => {
    expectCsrfFailure(() =>
      assertCsrf(post({ origin: "https://evil.example", [CSRF_HEADER]: TOKEN })),
    );
  });

  it("rejects a lookalike origin", () => {
    expectCsrfFailure(() =>
      assertCsrf(post({ origin: "http://localhost:3000.evil.example", [CSRF_HEADER]: TOKEN })),
    );
  });

  it("rejects no Origin and a cross-site fetch", () => {
    expectCsrfFailure(() =>
      assertCsrf(post({ "sec-fetch-site": "cross-site", [CSRF_HEADER]: TOKEN })),
    );
    expectCsrfFailure(() => assertCsrf(post({ [CSRF_HEADER]: TOKEN })));
  });

  it("rejects a missing or mismatched token", () => {
    expectCsrfFailure(() => assertCsrf(post({ origin: "http://localhost:3000" })));
    expectCsrfFailure(() =>
      assertCsrf(post({ origin: "http://localhost:3000", [CSRF_HEADER]: "wrong" })),
    );
    expectCsrfFailure(() =>
      assertCsrf(post({ origin: "http://localhost:3000", [CSRF_HEADER]: TOKEN }, null)),
    );
  });
});
