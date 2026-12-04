import { z } from "zod";
import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { AppError } from "@/lib/http/errors";
import { getClientIp, parseJson } from "@/lib/http/request";
import { rateLimit } from "@/lib/http/rate-limit";
import { requireStaff } from "@/lib/auth/dal";
import { updateUser } from "@/lib/admin/users";
import { updateUserSchema } from "@/lib/validation/admin";

/**
 * PATCH /api/admin/users/:id  { role?, disabled? }
 * Staff only; finer rules (who may change whom, last super admin) live in lib/admin/policy.ts.
 */
export const PATCH = apiRoute<RouteContext<"/api/admin/users/[id]">>(async (req, ctx) => {
  const actor = await requireStaff();
  await rateLimit(`admin:update:${actor.id}`, 60, 60);

  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) throw new AppError(404, "NOT_FOUND", "User not found");

  const change = await parseJson(req, updateUserSchema);
  const user = await updateUser(actor, id.data, change, getClientIp(req));
  return ok({ user });
});
