/**
 * Theme configuration shared by server and client (no server-only imports).
 *
 * A theme is three colors. Every other shade the UI uses (the Tailwind zinc, emerald,
 * red and amber scales) is derived from them in lib/themes/css.ts.
 */
export const THEME_COLOR_FIELDS = ["background", "foreground", "accent"] as const;
export type ThemeColorField = (typeof THEME_COLOR_FIELDS)[number];
export type ThemeColors = Record<ThemeColorField, string>;

export const THEME_COLOR_LABELS: Record<ThemeColorField, string> = {
  background: "Background",
  foreground: "Text",
  accent: "Accent",
};

export const THEME_COLOR_HINTS: Record<ThemeColorField, string> = {
  background: "Page background. Panels and borders are shaded from it.",
  foreground: "Main text color. Muted text is blended toward the background.",
  accent: "Buttons and highlights. Button text is white.",
};

/** Lowercase #rrggbb only: the value is written into a stylesheet, so nothing else is allowed. */
export const HEX_COLOR = /^#[0-9a-f]{6}$/;

export const MAX_THEME_NAME_LENGTH = 40;
export const MAX_CUSTOM_THEMES = 50;

/** WCAG contrast minimums. Text uses AAA so blended (muted) shades stay readable. */
export const MIN_TEXT_CONTRAST = 7;
/** Accent against the background (non-text UI), and white button text on the accent. */
export const MIN_ACCENT_CONTRAST = 3;

/**
 * Built-in themes, inserted by the `themes` migration with these fixed ids.
 * They can be activated but never edited or deleted.
 * DEFAULT_THEME_ID is the original look: when it's active no override is emitted,
 * and staff pages always use it.
 */
export const DEFAULT_THEME_ID = "00000000-0000-4000-8000-000000000001";
export const LIGHT_THEME_ID = "00000000-0000-4000-8000-000000000002";
