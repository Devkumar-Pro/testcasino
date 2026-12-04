import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/dal";
import { ROUTES } from "@/lib/auth/routes";
import { isStaff } from "@/lib/auth/roles";
import { SessionRestore } from "@/components/auth/SessionRestore";
import { LogoutButton } from "@/components/auth/LogoutButton";

/**
 * Gate for signed-in pages. This is a UX boundary, not the security boundary:
 * layouts are not re-rendered on every client navigation, so every API route and
 * every page checks the session itself (DAL / getPageUser).
 * Nav links only reflect the role; hiding a link is not access control.
 */
export default async function ProtectedLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  if (!user) return <SessionRestore />;

  const staff = isStaff(user.role);
  const linkClass = "text-zinc-300 hover:text-white";

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-zinc-800 px-6 py-3">
        <nav aria-label="Main" className="flex items-center gap-4 text-sm">
          <span className="font-semibold">Test Casino</span>
          {!user.mustChangePassword && (
            <>
              {staff ? (
                <Link href={ROUTES.adminUsers} className={linkClass}>
                  Users
                </Link>
              ) : (
                <Link href={ROUTES.lobby} className={linkClass}>
                  Lobby
                </Link>
              )}
              <Link href={ROUTES.account} className={linkClass}>
                Account
              </Link>
            </>
          )}
        </nav>
        <div className="flex items-center gap-3">
          {staff && (
            <span className="rounded bg-amber-900/60 px-2 py-0.5 text-xs text-amber-200">
              {user.role === "SUPER_ADMIN" ? "Super admin" : "Admin"}
            </span>
          )}
          <span className="hidden text-sm text-zinc-400 sm:inline">{user.email}</span>
          <LogoutButton />
        </div>
      </header>
      <main className="flex flex-1 flex-col p-6">{children}</main>
    </div>
  );
}
