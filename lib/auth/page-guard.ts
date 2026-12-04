import "server-only";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/dal";
import { ROUTES } from "@/lib/auth/routes";
import type { AppRole } from "@/lib/auth/roles";

type Options = {
  /** Only the change-password page sets this. */
  allowPendingPasswordChange?: boolean;
  /** Restrict the page to these roles; anyone else gets a 404 (the page's existence isn't revealed). */
  roles?: readonly AppRole[];
};

/**
 * Session check for protected PAGES. Returns null when there's no valid session
 * (the caller renders <SessionRestore/>). Redirects users with a temporary password
 * to the change-password page, and 404s users without the required role.
 */
export async function getPageUser(options: Options = {}): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  if (user.mustChangePassword && !options.allowPendingPasswordChange) {
    redirect(ROUTES.changePassword);
  }
  if (options.roles && !options.roles.includes(user.role)) {
    notFound();
  }
  return user;
}
