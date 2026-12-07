import { z } from "zod";
import { BANNER_AUDIENCES, MAX_SORT_ORDER } from "@/lib/banners/constants";

/**
 * Banner text fields arrive as multipart form strings, so every schema here parses
 * strings. The admin form runs the same schemas before submitting.
 */

/** "" clears an optional field (null); absent leaves it unchanged (undefined). */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    .transform((v) => (v === "" ? null : v));

/**
 * A same-origin path ("/lobby") or an https URL. Rejects javascript:, data:, http:,
 * protocol-relative "//host" and backslash tricks, so the link is always safe to render.
 */
export function isSafeCtaUrl(value: string): boolean {
  if (/[\\\u0000-\u001f\u007f\s]/.test(value)) return false;
  if (value.startsWith("/")) return !value.startsWith("//");
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.length > 0 && !url.username && !url.password;
  } catch {
    return false;
  }
}

const ctaUrl = optionalText(2048).refine((v) => v === null || isSafeCtaUrl(v), {
  message: "Use a path like /lobby or an https:// link",
});

const formBoolean = z.enum(["true", "false"]).transform((v) => v === "true");

const fields = {
  title: z.string().trim().min(1, "Title is required").max(120, "Must be 120 characters or fewer"),
  description: optionalText(500),
  ctaLabel: optionalText(40),
  ctaUrl,
  audience: z.enum(BANNER_AUDIENCES),
  isActive: formBoolean,
  sortOrder: z
    .string()
    .trim()
    .regex(/^\d+$/, "Use a whole number")
    .transform(Number)
    .refine((n) => n <= MAX_SORT_ORDER, `Must be ${MAX_SORT_ORDER} or less`),
};

/** A CTA needs both a label and a link, or neither. Returns the failing field. */
export function ctaFieldError(
  label: string | null | undefined,
  url: string | null | undefined,
): { path: "ctaLabel" | "ctaUrl"; message: string } | null {
  if (label && !url) return { path: "ctaUrl", message: "Add a link for the button" };
  if (url && !label) return { path: "ctaLabel", message: "Add a label for the button" };
  return null;
}

export const createBannerSchema = z
  .object({
    ...fields,
    description: fields.description.optional().transform((v) => v ?? null),
    ctaLabel: fields.ctaLabel.optional().transform((v) => v ?? null),
    ctaUrl: fields.ctaUrl.optional().transform((v) => v ?? null),
    audience: fields.audience.default("EVERYONE"),
    isActive: fields.isActive.default(true),
    sortOrder: fields.sortOrder.default(0),
  })
  .superRefine((v, ctx) => {
    const issue = ctaFieldError(v.ctaLabel, v.ctaUrl);
    if (issue) ctx.addIssue({ code: "custom", path: [issue.path], message: issue.message });
  });

/** Every field optional; the CTA pairing is checked against the merged result in the service. */
export const updateBannerSchema = z.object(fields).partial();

export type CreateBannerInput = z.output<typeof createBannerSchema>;
export type UpdateBannerInput = z.output<typeof updateBannerSchema>;
