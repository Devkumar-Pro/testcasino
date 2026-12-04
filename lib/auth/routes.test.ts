import { isProtectedPath, loginPathWithNext, safeNextPath } from "@/lib/auth/routes";

describe("safeNextPath (open-redirect guard)", () => {
  it.each([
    ["/account", "/account"],
    ["/lobby?tab=slots#top", "/lobby?tab=slots#top"],
    ["/account/../lobby", "/lobby"],
  ])("allows same-origin path %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    ["absolute URL", "https://evil.example/phish"],
    ["protocol-relative", "//evil.example"],
    ["backslash host", "/\\evil.example"],
    ["backslash anywhere", "/foo\\bar"],
    ["javascript: scheme", "javascript:alert(1)"],
    ["data: scheme", "data:text/html,x"],
    ["no leading slash", "account"],
    ["tab character", "/\t/evil.example"],
    ["newline", "/acc\nount"],
    ["empty", ""],
    ["non-string", 42],
    ["too long", `/${"a".repeat(3000)}`],
    ["login loop", "/login?next=/account"],
    ["register page", "/register"],
  ])("rejects %s", (_label, input) => {
    expect(safeNextPath(input)).toBe("/lobby");
  });

  it("uses the provided fallback", () => {
    expect(safeNextPath("//evil", "/")).toBe("/");
  });
});

describe("loginPathWithNext", () => {
  it("encodes the current path", () => {
    expect(loginPathWithNext("/account?x=1")).toBe("/login?next=%2Faccount%3Fx%3D1");
  });
  it("drops an unsafe path", () => {
    expect(loginPathWithNext("//evil")).toBe("/login");
  });
});

describe("isProtectedPath", () => {
  it.each([
    ["/lobby", true],
    ["/account/settings", true],
    ["/lobbyist", false],
    ["/login", false],
    ["/", false],
  ])("%s → %s", (path, expected) => {
    expect(isProtectedPath(path)).toBe(expected);
  });
});
