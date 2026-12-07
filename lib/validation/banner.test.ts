import { createBannerSchema, ctaFieldError, isSafeCtaUrl, updateBannerSchema } from "@/lib/validation/banner";

describe("isSafeCtaUrl", () => {
  it.each(["/lobby", "/register?ref=banner#top", "https://example.com/promo"])("accepts %s", (url) => {
    expect(isSafeCtaUrl(url)).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "http://example.com",
    "//evil.example",
    "/\\evil.example",
    "https://user:pass@example.com",
    "/lobby\n",
    "lobby",
    "",
  ])("rejects %j", (url) => {
    expect(isSafeCtaUrl(url)).toBe(false);
  });
});

describe("ctaFieldError", () => {
  it("requires label and link together", () => {
    expect(ctaFieldError("Play", null)?.path).toBe("ctaUrl");
    expect(ctaFieldError(null, "/lobby")?.path).toBe("ctaLabel");
    expect(ctaFieldError("Play", "/lobby")).toBeNull();
    expect(ctaFieldError(null, null)).toBeNull();
  });
});

describe("createBannerSchema", () => {
  it("applies defaults and turns empty optional fields into null", () => {
    expect(createBannerSchema.parse({ title: "  Welcome  ", description: "", ctaLabel: "", ctaUrl: "" })).toEqual({
      title: "Welcome",
      description: null,
      ctaLabel: null,
      ctaUrl: null,
      audience: "EVERYONE",
      isActive: true,
      sortOrder: 0,
    });
  });

  it("parses form strings", () => {
    const parsed = createBannerSchema.parse({
      title: "Bonus",
      ctaLabel: "Join",
      ctaUrl: "/register",
      audience: "SIGNED_OUT",
      isActive: "false",
      sortOrder: "3",
    });
    expect(parsed).toMatchObject({ audience: "SIGNED_OUT", isActive: false, sortOrder: 3 });
  });

  it.each([
    [{ title: "" }, "title"],
    [{ title: "x".repeat(121) }, "title"],
    [{ title: "A", audience: "ADMINS" }, "audience"],
    [{ title: "A", sortOrder: "-1" }, "sortOrder"],
    [{ title: "A", sortOrder: "1.5" }, "sortOrder"],
    [{ title: "A", sortOrder: "10000" }, "sortOrder"],
    [{ title: "A", isActive: "yes" }, "isActive"],
    [{ title: "A", ctaLabel: "Go", ctaUrl: "javascript:alert(1)" }, "ctaUrl"],
    [{ title: "A", ctaLabel: "Go" }, "ctaUrl"],
  ])("rejects %j", (input, path) => {
    const result = createBannerSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0])).toContain(path);
  });

  it("strips unknown keys", () => {
    expect(createBannerSchema.parse({ title: "A", createdById: "x" })).not.toHaveProperty("createdById");
  });
});

describe("updateBannerSchema", () => {
  it("leaves absent fields undefined and clears empty ones", () => {
    expect(updateBannerSchema.parse({ isActive: "false", ctaUrl: "" })).toEqual({ isActive: false, ctaUrl: null });
  });
});
