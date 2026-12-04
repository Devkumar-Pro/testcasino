import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { AppError } from "@/lib/http/errors";
import { getClientIp, parseJson } from "@/lib/http/request";
import { rateLimit } from "@/lib/http/rate-limit";
import { requireStaff, requireSuperAdmin } from "@/lib/auth/dal";
import { createStaff, listUsers } from "@/lib/admin/users";
import { createStaffSchema, listUsersQuerySchema } from "@/lib/validation/admin";

/** GET /api/admin/users?q=&role=&cursor=&limit=: staff only. */
export const GET = apiRoute(async (req) => {
  await requireStaff();

  const parsed = listUsersQuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid query");

  return ok(await listUsers(parsed.data));
});

/**
 * POST /api/admin/users: SUPER_ADMIN creates a staff account.
 * The one-time password is returned once, in this response only.
 */
export const POST = apiRoute(async (req) => {
  const actor = await requireSuperAdmin();
  await rateLimit(`admin:create:${actor.id}`, 10, 60 * 60);

  const input = await parseJson(req, createStaffSchema);
  const result = await createStaff(actor, input, getClientIp(req));
  return ok(result, { status: 201 });
});
