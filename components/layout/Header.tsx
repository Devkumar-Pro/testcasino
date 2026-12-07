"use client";

import Link from "next/link";
import { isStaff } from "@/lib/auth/roles";
import { ROUTES } from "@/lib/auth/routes";
import { useAppSelector } from "@/store/hooks";
import { LogoutButton } from "@/components/auth/LogoutButton";

const linkBase =
  "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2";

/** Signed out: sign in / create account. Signed in: role badge, email, sign out. */
export function Header() {
  const user = useAppSelector((s) => s.auth.user);

  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-end gap-3 border-b border-zinc-800 bg-zinc-950/90 px-6 backdrop-blur">
      {user ? (
        <>
          {isStaff(user.role) && (
            <span className="rounded bg-amber-900/60 px-2 py-0.5 text-xs text-amber-200">
              {user.role === "SUPER_ADMIN" ? "Super admin" : "Admin"}
            </span>
          )}
          <span className="hidden truncate text-sm text-zinc-400 sm:inline">{user.email}</span>
          <LogoutButton />
        </>
      ) : (
        <>
          <Link
            href={ROUTES.login}
            className={`${linkBase} border border-zinc-600 text-zinc-100 hover:bg-zinc-800 focus-visible:outline-zinc-400`}
          >
            Sign in
          </Link>
          <Link
            href={ROUTES.register}
            className={`${linkBase} bg-emerald-600 text-white hover:bg-emerald-500 focus-visible:outline-emerald-400`}
          >
            Create account
          </Link>
        </>
      )}
    </header>
  );
}
