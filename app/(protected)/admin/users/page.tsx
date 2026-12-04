import type { Metadata } from "next";
import { getPageUser } from "@/lib/auth/page-guard";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { SessionRestore } from "@/components/auth/SessionRestore";
import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import { CreateStaffForm } from "@/components/admin/CreateStaffForm";

export const metadata: Metadata = { title: "Users · Admin · Test Casino" };

// Reads the session (or request params) before rendering so it can 404/redirect; a
// root-layout `instant = false` does not cover navigations between sibling pages.
export const instant = false;

export default async function AdminUsersPage() {
  // Non-staff get a 404, so the admin area's existence isn't revealed. APIs check again.
  const user = await getPageUser({ roles: STAFF_ROLES });
  if (!user) return <SessionRestore />;

  const actor = { id: user.id, role: user.role };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <h1 className="text-2xl font-semibold">Users</h1>
      {user.role === "SUPER_ADMIN" && <CreateStaffForm />}
      <AdminUsersPanel actor={actor} />
    </div>
  );
}
