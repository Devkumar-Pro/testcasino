import type { Metadata } from "next";
import { getPageUser } from "@/lib/auth/page-guard";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { SessionRestore } from "@/components/auth/SessionRestore";
import { AdminThemesPanel } from "@/components/admin/themes/AdminThemesPanel";

export const metadata: Metadata = { title: "Themes · Admin · Test Casino" };

// Reads the session before rendering so it can 404/redirect; a root-layout
// `instant = false` does not cover navigations between sibling pages.
export const instant = false;

export default async function AdminThemesPage() {
  // Non-staff get a 404, so the admin area's existence isn't revealed. APIs check again.
  const user = await getPageUser({ roles: STAFF_ROLES });
  if (!user) return <SessionRestore />;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Player themes</h1>
        <p className="text-sm text-zinc-400">
          The active theme colors the site for players and signed-out visitors. Dark and Light are
          built in; add your own or duplicate one to start. Staff pages always use the default Dark
          theme.
        </p>
      </div>
      <AdminThemesPanel />
    </div>
  );
}
