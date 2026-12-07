import {
  HEX_COLOR,
  MIN_ACCENT_CONTRAST,
  MIN_TEXT_CONTRAST,
  type ThemeColorField,
  type ThemeColors,
} from "@/lib/themes/constants";

export const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && HEX_COLOR.test(value);

/** WCAG 2 relative luminance of a #rrggbb color (0 = black, 1 = white). */
export function relativeLuminance(hex: string): number {
  const channel = (offset: number) => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG 2 contrast ratio, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Dark backgrounds get `color-scheme: dark` (native controls, scrollbars). */
export const isDarkColor = (hex: string) => relativeLuminance(hex) < 0.18;

export type ContrastCheck = {
  key: "text" | "accent" | "buttonText";
  label: string;
  ratio: number;
  min: number;
  /** The field to blame when the check fails. */
  field: ThemeColorField;
};

/** The readability checks a theme must pass. Only call with valid hex colors. */
export function contrastChecks(colors: ThemeColors): ContrastCheck[] {
  return [
    {
      key: "text",
      label: "Text on background",
      ratio: contrastRatio(colors.foreground, colors.background),
      min: MIN_TEXT_CONTRAST,
      field: "foreground",
    },
    {
      key: "accent",
      label: "Accent on background",
      ratio: contrastRatio(colors.accent, colors.background),
      min: MIN_ACCENT_CONTRAST,
      field: "accent",
    },
    {
      key: "buttonText",
      label: "White button text on accent",
      ratio: contrastRatio("#ffffff", colors.accent),
      min: MIN_ACCENT_CONTRAST,
      field: "accent",
    },
  ];
}

export const formatRatio = (ratio: number) => `${(Math.floor(ratio * 10) / 10).toFixed(1)}:1`;

/** First failing check per field, as form/API field errors. */
export function contrastIssues(colors: ThemeColors): { path: ThemeColorField; message: string }[] {
  const issues: { path: ThemeColorField; message: string }[] = [];
  for (const check of contrastChecks(colors)) {
    if (check.ratio >= check.min || issues.some((i) => i.path === check.field)) continue;
    issues.push({
      path: check.field,
      message: `${check.label} is ${formatRatio(check.ratio)}; needs at least ${check.min}:1`,
    });
  }
  return issues;
}
