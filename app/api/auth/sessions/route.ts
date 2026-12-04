import { apiRoute } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { requireUser } from "@/lib/auth/dal";
import { listActiveSessions } from "@/lib/auth/sessions-query";

/** GET /api/auth/sessions: the current user's active devices. */
export const GET = apiRoute(async () => {
  const user = await requireUser();
  const sessions = await listActiveSessions(user.id, user.sessionId);
  return ok({ sessions });
});
