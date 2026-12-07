import { isDarkColor, isHexColor } from "@/lib/themes/color";
import type { ThemeColors } from "@/lib/themes/constants";

/**
 * Turns a theme's three colors into overrides for the Tailwind palette variables the UI
 * already uses (zinc = neutrals, emerald = accent, red/amber = status). Components keep
 * their classes; only the variables behind them change.
 *
 * Shared by the root layout (a nonced <style> for players) and the admin preview (an
 * element's style, set by React through the CSSOM, which the CSP allows).
 */

const BG = "var(--theme-bg)";
const FG = "var(--theme-fg)";

/** `percent`% of `b` blended into `a`. */
const mix = (a: string, b: string, percent: number) =>
  percent === 0 ? a : `color-mix(in oklab, ${b} ${percent}%, ${a})`;

/** Neutral shade -> share of text color blended into the background (approximates zinc). */
const NEUTRAL_SCALE: Record<string, number> = {
  50: 100,
  100: 97,
  200: 91,
  300: 84,
  400: 66,
  500: 48,
  600: 36,
  700: 27,
  800: 16,
  900: 8,
  950: 0,
};

/**
 * Colored shade -> blend of the base (the 600 shade, used for buttons) toward the text
 * color (lighter shades: < 600) or the background (darker shades: > 600). On a light
 * theme that flips, so "-400 text" stays readable and "-950 tints" stay subtle.
 */
const COLOR_SCALE: Record<string, { toward: "fg" | "bg"; percent: number }> = {
  50: { toward: "fg", percent: 85 },
  100: { toward: "fg", percent: 75 },
  200: { toward: "fg", percent: 62 },
  300: { toward: "fg", percent: 48 },
  400: { toward: "fg", percent: 30 },
  500: { toward: "fg", percent: 12 },
  600: { toward: "fg", percent: 0 },
  700: { toward: "bg", percent: 20 },
  800: { toward: "bg", percent: 40 },
  900: { toward: "bg", percent: 60 },
  950: { toward: "bg", percent: 75 },
};

/** Status colors are fixed (Tailwind red-600 / amber-600); only their shades adapt. */
const STATUS_BASES = { red: "#dc2626", amber: "#d97706" } as const;

export type ThemeCssVars = Record<`--${string}`, string>;

function colorScale(name: string, baseVar: string): ThemeCssVars {
  const vars: ThemeCssVars = {};
  for (const [shade, { toward, percent }] of Object.entries(COLOR_SCALE)) {
    vars[`--color-${name}-${shade}`] = mix(baseVar, toward === "fg" ? FG : BG, percent);
  }
  return vars;
}

/** CSS custom properties for a theme, or null unless every color is a strict #rrggbb. */
export function themeCssVars(colors: ThemeColors): ThemeCssVars | null {
  const { background, foreground, accent } = colors;
  if (![background, foreground, accent].every(isHexColor)) return null;

  const vars: ThemeCssVars = {
    "--theme-bg": background,
    "--theme-fg": foreground,
    "--theme-accent": accent,
    "--theme-red": STATUS_BASES.red,
    "--theme-amber": STATUS_BASES.amber,
    // globals.css colors <body> with these.
    "--background": BG,
    "--foreground": FG,
  };
  for (const [shade, percent] of Object.entries(NEUTRAL_SCALE)) {
    vars[`--color-zinc-${shade}`] = mix(BG, FG, percent);
  }
  Object.assign(
    vars,
    colorScale("emerald", "var(--theme-accent)"),
    colorScale("red", "var(--theme-red)"),
    colorScale("amber", "var(--theme-amber)"),
  );
  return vars;
}

/**
 * A complete stylesheet applying the theme to the page. `:root:root` outranks both
 * Tailwind's @theme defaults and the :root rules in globals.css, whatever the load order.
 */
export function themeStyleSheet(colors: ThemeColors): string | null {
  const vars = themeCssVars(colors);
  if (!vars) return null;
  const scheme = isDarkColor(colors.background) ? "dark" : "light";
  const body = Object.entries(vars)
    .map(([name, value]) => `${name}:${value};`)
    .join("");
  return `:root:root{color-scheme:${scheme};${body}}`;
}
