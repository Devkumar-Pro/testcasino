/**
 * Banner configuration shared by server and client (no server-only imports).
 * BANNER_AUDIENCES must match `enum BannerAudience` in prisma/schema.prisma.
 */
export const BANNER_AUDIENCES = ["EVERYONE", "SIGNED_OUT", "SIGNED_IN"] as const;
export type BannerAudience = (typeof BANNER_AUDIENCES)[number];

export const AUDIENCE_LABELS: Record<BannerAudience, string> = {
  EVERYONE: "Everyone",
  SIGNED_OUT: "Signed-out visitors",
  SIGNED_IN: "Signed-in users",
};

/** SVG is deliberately excluded: it can carry script. */
export const BANNER_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type BannerImageType = (typeof BANNER_IMAGE_TYPES)[number];

export const MAX_BANNER_IMAGE_BYTES = 2 * 1024 * 1024;

/** Two images plus text fields and multipart overhead. */
export const MAX_BANNER_REQUEST_BYTES = 2 * MAX_BANNER_IMAGE_BYTES + 64 * 1024;

export const BANNER_IMAGE_FIELDS = { desktop: "desktopImage", mobile: "mobileImage" } as const;

/** Guidance shown to admins; any size works (images are cropped to fit). */
export const BANNER_IMAGE_HINTS = {
  desktop: "Shown on screens 768px and wider. Recommended 1920×640 (3:1).",
  mobile: "Shown on phones. Recommended 1200×900 (4:3).",
} as const;

/** Lowest-first display order. Matches the schema's limit. */
export const MAX_SORT_ORDER = 9999;

export const bannerImageUrl = (imageId: string) => `/api/banners/images/${imageId}`;

/** CTA links to another site open in a new tab; same-origin paths use client navigation. */
export const isExternalUrl = (url: string) => /^https:\/\//i.test(url);
