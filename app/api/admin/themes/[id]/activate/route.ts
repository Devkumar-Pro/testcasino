import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { getClientIp } from "@/lib/http/request";
import { rateLimit } from "@/lib/http/rate-limit";
import { requireStaff } from "@/lib/auth/dal";
import { activateTheme } from "@/lib/themes/themes";
import { themeId } from "@/lib/themes/route-params";

type Ctx = RouteContext<"/api/admin/themes/[id]/activate">;

/** POST /api/admin/themes/:id/activate: staff only. Makes this the theme players see. */
export const POST = apiRoute<Ctx>(async (req, ctx) => {
  const actor = await requireStaff();
  await rateLimit(`admin:theme:${actor.id}`, 60, 60 * 60);
  const id = themeId((await ctx.params).id);

  const theme = await activateTheme(actor, id, getClientIp(req));
  return ok({ theme });
});
