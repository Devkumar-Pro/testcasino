import { z } from "zod";
import { apiRoute } from "@/lib/http/route";
import { AppError } from "@/lib/http/errors";
import { getCurrentUserOrNull, isStaff } from "@/lib/auth/dal";
import { getBannerImage } from "@/lib/banners/banners";

const notFound = () => new AppError(404, "NOT_FOUND", "Image not found");

/**
 * GET /api/banners/images/:id: public for active banners (with or without a session);
 * images of inactive banners are visible to staff only (admin previews).
 * Image rows are immutable (a replacement gets a new id), so public copies cache well.
 */
export const GET = apiRoute<RouteContext<"/api/banners/images/[id]">>(async (_req, ctx) => {
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) throw notFound();

  const image = await getBannerImage(id.data);
  if (!image) throw notFound();

  if (!image.isPublic) {
    const user = await getCurrentUserOrNull();
    // 404, not 403: don't reveal that an unpublished banner exists.
    if (!user || !isStaff(user.role)) throw notFound();
  }

  return new Response(new Blob([new Uint8Array(image.data)]), {
    headers: {
      "Content-Type": image.mimeType,
      "Content-Length": String(image.data.byteLength),
      "Content-Disposition": "inline",
      "Cache-Control": image.isPublic ? "public, max-age=86400, immutable" : "private, no-store",
    },
  });
});
