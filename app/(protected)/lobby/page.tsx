import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPageUser } from "@/lib/auth/page-guard";
import { homeFor } from "@/lib/auth/routes";
import { isStaff } from "@/lib/auth/roles";
import { SessionRestore } from "@/components/auth/SessionRestore";

export const metadata: Metadata = { title: "Lobby · Test Casino" };

// Reads the session (or request params) before rendering so it can 404/redirect; a
// root-layout `instant = false` does not cover navigations between sibling pages.
export const instant = false;

export default async function LobbyPage() {
  // Checked here too: the layout gate alone doesn't run on every client navigation.
  const user = await getPageUser();
  if (!user) return <SessionRestore />;
  // Staff accounts can't play; game APIs enforce this with requirePlayer().
  if (isStaff(user.role)) redirect(homeFor(user.role));

  return (
    <section className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">Lobby</h1>
      <p className="text-zinc-400">Welcome back, {user.email}. Games will appear here.</p>
    </section>
  );
}
