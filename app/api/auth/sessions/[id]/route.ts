import { z } from "zod";
import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { AppError } from "@/lib/http/errors";
import { requireUser } from "@/lib/auth/dal";
import { revokeOwnSession } from "@/lib/auth/sessions-query";
import { clearAuthCookies } from "@/lib/auth/cookies";

const notFound = () => new AppError(404, "NOT_FOUND", "Session not found");

/**
 * DELETE /api/auth/sessions/:id: signs out one device.
 * Ownership is enforced in the query; another user's session id is a 404, not a 403,
 * so ids can't be probed.
 */
export const DELETE = apiRoute<RouteContext<"/api/auth/sessions/[id]">>(async (_req, ctx) => {
  const user = await requireUser();

  const parsed = z.uuid().safeParse((await ctx.params).id);
  if (!parsed.success) throw notFound();
  const sessionId = parsed.data;

  if (!(await revokeOwnSession(user.id, sessionId))) throw notFound();

  const res = ok({ revoked: true, current: sessionId === user.sessionId });
  if (sessionId === user.sessionId) clearAuthCookies(res);
  return res;
});
