import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { getClientIp, parseMultipart } from "@/lib/http/request";
import { rateLimit } from "@/lib/http/rate-limit";
import { requireStaff } from "@/lib/auth/dal";
import { createBanner, listBannersForAdmin } from "@/lib/banners/banners";
import { readImageUpload } from "@/lib/banners/image";
import { BANNER_IMAGE_FIELDS, MAX_BANNER_REQUEST_BYTES } from "@/lib/banners/constants";
import { createBannerSchema } from "@/lib/validation/banner";

/** GET /api/admin/banners: staff only. All banners, active or not, in display order. */
export const GET = apiRoute(async () => {
  await requireStaff();
  return ok({ banners: await listBannersForAdmin() });
});

/**
 * POST /api/admin/banners (multipart/form-data): staff only.
 * Text fields per createBannerSchema; desktopImage and mobileImage are both required.
 */
export const POST = apiRoute(async (req) => {
  const actor = await requireStaff();
  await rateLimit(`admin:banner:${actor.id}`, 60, 60 * 60);

  const { fields, files } = await parseMultipart(req, createBannerSchema, {
    maxBytes: MAX_BANNER_REQUEST_BYTES,
  });
  const desktop = await readImageUpload(files.get(BANNER_IMAGE_FIELDS.desktop), BANNER_IMAGE_FIELDS.desktop, true);
  const mobile = await readImageUpload(files.get(BANNER_IMAGE_FIELDS.mobile), BANNER_IMAGE_FIELDS.mobile, true);

  const banner = await createBanner(actor, fields, { desktop, mobile }, getClientIp(req));
  return ok({ banner }, { status: 201 });
});
