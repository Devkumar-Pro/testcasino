import { z } from "zod";
import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { AppError } from "@/lib/http/errors";
import { getClientIp, parseMultipart } from "@/lib/http/request";
import { rateLimit } from "@/lib/http/rate-limit";
import { requireStaff } from "@/lib/auth/dal";
import { deleteBanner, updateBanner } from "@/lib/banners/banners";
import { readImageUpload } from "@/lib/banners/image";
import { BANNER_IMAGE_FIELDS, MAX_BANNER_REQUEST_BYTES } from "@/lib/banners/constants";
import { updateBannerSchema } from "@/lib/validation/banner";

type Ctx = RouteContext<"/api/admin/banners/[id]">;

async function bannerId(ctx: Ctx): Promise<string> {
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) throw new AppError(404, "NOT_FOUND", "Banner not found");
  return id.data;
}

/**
 * PATCH /api/admin/banners/:id (multipart/form-data): staff only.
 * Send only the fields to change; desktopImage / mobileImage replace the current images.
 */
export const PATCH = apiRoute<Ctx>(async (req, ctx) => {
  const actor = await requireStaff();
  await rateLimit(`admin:banner:${actor.id}`, 60, 60 * 60);
  const id = await bannerId(ctx);

  const { fields, files } = await parseMultipart(req, updateBannerSchema, {
    maxBytes: MAX_BANNER_REQUEST_BYTES,
  });
  const desktop = await readImageUpload(files.get(BANNER_IMAGE_FIELDS.desktop), BANNER_IMAGE_FIELDS.desktop, false);
  const mobile = await readImageUpload(files.get(BANNER_IMAGE_FIELDS.mobile), BANNER_IMAGE_FIELDS.mobile, false);

  if (Object.keys(fields).length === 0 && !desktop && !mobile) {
    throw new AppError(400, "VALIDATION_ERROR", "Nothing to update");
  }

  const banner = await updateBanner(actor, id, fields, { desktop, mobile }, getClientIp(req));
  return ok({ banner });
});

/** DELETE /api/admin/banners/:id: staff only. Removes the banner and its images. */
export const DELETE = apiRoute<Ctx>(async (req, ctx) => {
  const actor = await requireStaff();
  await rateLimit(`admin:banner:${actor.id}`, 60, 60 * 60);
  const id = await bannerId(ctx);

  await deleteBanner(actor, id, getClientIp(req));
  return ok({ id });
});
