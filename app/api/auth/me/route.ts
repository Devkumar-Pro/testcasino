import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { requireUser, toPublicUser } from "@/lib/auth/dal";

/** GET /api/auth/me: the signed-in user, or 401 (the client should then call /refresh once). */
export const GET = apiRoute(async () => {
  const user = await requireUser({ allowPendingPasswordChange: true });
  return ok({ user: toPublicUser(user) });
});
