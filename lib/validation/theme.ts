import { z } from "zod";
import { contrastIssues, isHexColor } from "@/lib/themes/color";
import { HEX_COLOR, MAX_THEME_NAME_LENGTH } from "@/lib/themes/constants";

const hexColor = z
  .string()
  .trim()
  .toLowerCase()
  .regex(HEX_COLOR, "Use a hex color like #1a2b3c");

/**
 * A custom theme, for both create and update (the form always sends every field).
 * The admin form runs the same schema before submitting.
 */
export const themeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(MAX_THEME_NAME_LENGTH, `Must be ${MAX_THEME_NAME_LENGTH} characters or fewer`),
    background: hexColor,
    foreground: hexColor,
    accent: hexColor,
  })
  .superRefine((v, ctx) => {
    // zod still runs this after a regex failure: only compare colors that are valid.
    if (![v.background, v.foreground, v.accent].every(isHexColor)) return;
    for (const issue of contrastIssues(v)) {
      ctx.addIssue({ code: "custom", path: [issue.path], message: issue.message });
    }
  });

export type ThemeInput = z.output<typeof themeSchema>;
