import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { getClientIp, parseJson } from "@/lib/http/request";
import { rateLimit } from "@/lib/http/rate-limit";
import { requireStaff } from "@/lib/auth/dal";
import { deleteTheme, updateTheme } from "@/lib/themes/themes";
import { themeId } from "@/lib/themes/route-params";
import { themeSchema } from "@/lib/validation/theme";

type Ctx = RouteContext<"/api/admin/themes/[id]">;

/** PATCH /api/admin/themes/:id: staff only. Replaces a custom theme's name and colors. */
export const PATCH = apiRoute<Ctx>(async (req, ctx) => {
  const actor = await requireStaff();
  await rateLimit(`admin:theme:${actor.id}`, 60, 60 * 60);
  const id = themeId((await ctx.params).id);

  const input = await parseJson(req, themeSchema);
  const theme = await updateTheme(actor, id, input, getClientIp(req));
  return ok({ theme });
});

/** DELETE /api/admin/themes/:id: staff only. Custom, inactive themes only. */
export const DELETE = apiRoute<Ctx>(async (req, ctx) => {
  const actor = await requireStaff();
  await rateLimit(`admin:theme:${actor.id}`, 60, 60 * 60);
  const id = themeId((await ctx.params).id);

  await deleteTheme(actor, id, getClientIp(req));
  return ok({ id });
});
