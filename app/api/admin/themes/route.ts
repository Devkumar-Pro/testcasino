import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { getClientIp, parseJson } from "@/lib/http/request";
import { rateLimit } from "@/lib/http/rate-limit";
import { requireStaff } from "@/lib/auth/dal";
import { createTheme, listThemesForAdmin } from "@/lib/themes/themes";
import { themeSchema } from "@/lib/validation/theme";

/** GET /api/admin/themes: staff only. Built-in and custom themes, with which one is active. */
export const GET = apiRoute(async () => {
  await requireStaff();
  return ok({ themes: await listThemesForAdmin() });
});

/** POST /api/admin/themes: staff only. Creates an inactive custom theme (body per themeSchema). */
export const POST = apiRoute(async (req) => {
  const actor = await requireStaff();
  await rateLimit(`admin:theme:${actor.id}`, 60, 60 * 60);

  const input = await parseJson(req, themeSchema);
  const theme = await createTheme(actor, input, getClientIp(req));
  return ok({ theme }, { status: 201 });
});
