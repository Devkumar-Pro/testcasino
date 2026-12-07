import { contrastIssues, contrastRatio, isDarkColor } from "@/lib/themes/color";
import { themeCssVars, themeStyleSheet } from "@/lib/themes/css";
import { themeSchema } from "@/lib/validation/theme";

const LIGHT = { background: "#ffffff", foreground: "#09090b", accent: "#047857" };
const DARK = { background: "#09090b", foreground: "#fafafa", accent: "#059669" };

describe("contrast", () => {
  it("matches WCAG reference values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });

  it("passes both built-in themes", () => {
    expect(contrastIssues(LIGHT)).toEqual([]);
    expect(contrastIssues(DARK)).toEqual([]);
  });

  it("blames the field that fails", () => {
    const issues = contrastIssues({ background: "#ffffff", foreground: "#999999", accent: "#fde047" });
    expect(issues.map((i) => i.path)).toEqual(["foreground", "accent"]);
  });

  it("detects dark backgrounds", () => {
    expect(isDarkColor(DARK.background)).toBe(true);
    expect(isDarkColor(LIGHT.background)).toBe(false);
  });
});

describe("themeStyleSheet", () => {
  it("overrides the palette variables the UI uses", () => {
    const css = themeStyleSheet(LIGHT)!;
    expect(css.startsWith(":root:root{color-scheme:light;")).toBe(true);
    expect(css).toContain("--theme-bg:#ffffff;");
    expect(css).toContain("--color-zinc-950:var(--theme-bg);");
    expect(css).toContain("--color-zinc-100:color-mix(in oklab, var(--theme-fg) 97%, var(--theme-bg));");
    expect(css).toContain("--color-emerald-600:var(--theme-accent);");
    expect(css).toContain("--color-red-950:");
    expect(css).toContain("--color-amber-300:");
    expect(themeStyleSheet(DARK)).toContain("color-scheme:dark;");
  });

  it("refuses anything that isn't a strict lowercase #rrggbb (no CSS injection)", () => {
    const attacks = ["red", "#fff", "#FFFFFF", "#000000;}body{display:none", "#00000g", "</style><script>"];
    for (const value of attacks) {
      expect(themeStyleSheet({ ...DARK, accent: value })).toBeNull();
      expect(themeCssVars({ ...DARK, background: value })).toBeNull();
    }
  });
});

describe("themeSchema", () => {
  it("trims and lowercases colors", () => {
    const parsed = themeSchema.parse({ name: "  Ocean ", background: " #0F172A", foreground: "#F8FAFC", accent: "#2563EB" });
    expect(parsed).toEqual({ name: "Ocean", background: "#0f172a", foreground: "#f8fafc", accent: "#2563eb" });
  });

  it("rejects bad colors, names and unreadable combinations", () => {
    expect(themeSchema.safeParse({ ...DARK, name: "" }).success).toBe(false);
    expect(themeSchema.safeParse({ ...DARK, name: "x".repeat(41) }).success).toBe(false);
    expect(themeSchema.safeParse({ ...DARK, name: "A", accent: "blue" }).success).toBe(false);

    const lowContrast = themeSchema.safeParse({ ...DARK, name: "A", foreground: "#222222" });
    expect(lowContrast.success).toBe(false);
    expect(lowContrast.error?.issues[0]).toMatchObject({ path: ["foreground"] });
  });
});
