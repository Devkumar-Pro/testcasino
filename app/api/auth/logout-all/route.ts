import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { requireUser } from "@/lib/auth/dal";
import { revokeAllSessions } from "@/lib/auth/session";
import { clearAuthCookies } from "@/lib/auth/cookies";

/** POST /api/auth/logout-all: revokes every session of the current user. */
export const POST = apiRoute(async () => {
  const user = await requireUser({ allowPendingPasswordChange: true });
  await revokeAllSessions(user.id);

  const res = ok({ loggedOut: true });
  clearAuthCookies(res);
  return res;
});
