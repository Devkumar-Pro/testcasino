import type { Metadata } from "next";
import Link from "next/link";
import { getPageUser } from "@/lib/auth/page-guard";
import { ROUTES } from "@/lib/auth/routes";
import { SessionRestore } from "@/components/auth/SessionRestore";
import { SessionsList } from "@/components/account/SessionsList";
import { LogoutButton } from "@/components/auth/LogoutButton";

export const metadata: Metadata = { title: "Account · Test Casino" };

// Reads the session (or request params) before rendering so it can 404/redirect; a
// root-layout `instant = false` does not cover navigations between sibling pages.
export const instant = false;

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "long" });

export default async function AccountPage() {
  const user = await getPageUser();
  if (!user) return <SessionRestore />;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <section aria-labelledby="profile-heading" className="flex flex-col gap-2">
        <h1 id="profile-heading" className="text-2xl font-semibold">
          Account
        </h1>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          <dt className="text-zinc-400">Email</dt>
          <dd>{user.email}</dd>
          <dt className="text-zinc-400">Role</dt>
          <dd>{user.role}</dd>
          <dt className="text-zinc-400">Member since</dt>
          <dd>{dateFormat.format(user.createdAt)}</dd>
        </dl>
      </section>

      <section aria-labelledby="password-heading" className="flex flex-col gap-2">
        <h2 id="password-heading" className="text-lg font-semibold">
          Password
        </h2>
        <p className="text-sm text-zinc-400">
          Changing your password signs out your other devices.{" "}
          <Link href={ROUTES.changePassword} className="text-emerald-400 hover:underline">
            Change password
          </Link>
        </p>
      </section>

      <section aria-labelledby="devices-heading" className="flex flex-col gap-3">
        <h2 id="devices-heading" className="text-lg font-semibold">
          Signed-in devices
        </h2>
        <SessionsList />
      </section>

      <section aria-labelledby="danger-heading" className="flex flex-col gap-3">
        <h2 id="danger-heading" className="text-lg font-semibold">
          Sign out everywhere
        </h2>
        <p className="text-sm text-zinc-400">
          Ends every session, including this one. Use this if you think someone else has access.
        </p>
        <div>
          <LogoutButton scope="all">Sign out of all devices</LogoutButton>
        </div>
      </section>
    </div>
  );
}
