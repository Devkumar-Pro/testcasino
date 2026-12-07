import type { Metadata } from "next";
import { getPageUser } from "@/lib/auth/page-guard";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { SessionRestore } from "@/components/auth/SessionRestore";
import { AdminBannersPanel } from "@/components/admin/banners/AdminBannersPanel";

export const metadata: Metadata = { title: "Banners · Admin · Test Casino" };

// Reads the session before rendering so it can 404/redirect; a root-layout
// `instant = false` does not cover navigations between sibling pages.
export const instant = false;

export default async function AdminBannersPage() {
  // Non-staff get a 404, so the admin area's existence isn't revealed. APIs check again.
  const user = await getPageUser({ roles: STAFF_ROLES });
  if (!user) return <SessionRestore />;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Home page banners</h1>
        <p className="text-sm text-zinc-400">
          Each banner has a desktop and a mobile image. Choose who sees it: everyone, signed-out
          visitors, or signed-in users.
        </p>
      </div>
      <AdminBannersPanel />
    </div>
  );
}
