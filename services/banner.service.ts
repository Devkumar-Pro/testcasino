import { http } from "@/lib/api/http";
import { BANNER_IMAGE_FIELDS, type BannerAudience } from "@/lib/banners/constants";

export type AdminBanner = {
  id: string;
  title: string;
  description: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  audience: BannerAudience;
  isActive: boolean;
  sortOrder: number;
  desktopImageUrl: string;
  mobileImageUrl: string;
  createdAt: string;
  updatedAt: string;
};

/** Text fields as the form holds them; "" clears an optional field. */
export type BannerFields = {
  title: string;
  description: string;
  ctaLabel: string;
  ctaUrl: string;
  audience: BannerAudience;
  isActive: boolean;
  sortOrder: number;
};

export type BannerImages = { desktop?: File | null; mobile?: File | null };

type Envelope<T> = { success: true; data: T };

/** Uploads can be up to ~4 MB: allow more than the default 15 s. */
const UPLOAD_TIMEOUT_MS = 60_000;

function toFormData(fields: Partial<BannerFields>, images: BannerImages): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) form.append(key, String(value));
  }
  if (images.desktop) form.append(BANNER_IMAGE_FIELDS.desktop, images.desktop);
  if (images.mobile) form.append(BANNER_IMAGE_FIELDS.mobile, images.mobile);
  return form;
}

/**
 * Admin banner API. Bodies are multipart/form-data (Axios sets the boundary).
 * The home page reads banners on the server, so there is no public list call here.
 */
export const bannerService = {
  async list(): Promise<AdminBanner[]> {
    const res = await http.get<Envelope<{ banners: AdminBanner[] }>>("/admin/banners");
    return res.data.data.banners;
  },

  async create(fields: BannerFields, images: { desktop: File; mobile: File }): Promise<AdminBanner> {
    const res = await http.post<Envelope<{ banner: AdminBanner }>>(
      "/admin/banners",
      toFormData(fields, images),
      { timeout: UPLOAD_TIMEOUT_MS },
    );
    return res.data.data.banner;
  },

  /** Send only what changed; images replace the current ones. */
  async update(id: string, fields: Partial<BannerFields>, images: BannerImages = {}): Promise<AdminBanner> {
    const res = await http.patch<Envelope<{ banner: AdminBanner }>>(
      `/admin/banners/${encodeURIComponent(id)}`,
      toFormData(fields, images),
      { timeout: UPLOAD_TIMEOUT_MS },
    );
    return res.data.data.banner;
  },

  async remove(id: string): Promise<void> {
    await http.delete(`/admin/banners/${encodeURIComponent(id)}`);
  },
};
