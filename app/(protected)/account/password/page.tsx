import type { Metadata } from "next";
import { getPageUser } from "@/lib/auth/page-guard";
import { SessionRestore } from "@/components/auth/SessionRestore";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";

export const metadata: Metadata = { title: "Change password · Test Casino" };

// Reads the session (or request params) before rendering so it can 404/redirect; a
// root-layout `instant = false` does not cover navigations between sibling pages.
export const instant = false;

export default async function ChangePasswordPage() {
  const user = await getPageUser({ allowPendingPasswordChange: true });
  if (!user) return <SessionRestore />;

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <h1 className="text-2xl font-semibold">Change password</h1>
      <ChangePasswordForm forced={user.mustChangePassword} />
    </div>
  );
}
