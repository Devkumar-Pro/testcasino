"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { homeFor, ROUTES } from "@/lib/auth/routes";
import { isStaff } from "@/lib/auth/roles";
import { useAppSelector } from "@/store/hooks";
import { isActivePath, navFor } from "@/components/layout/nav";
import { writeSidebarCollapsed } from "@/components/layout/sidebar-pref";
import { SidebarToggleIcon } from "@/components/layout/icons";

type Props = {
  /** Read from the preference cookie on the server, so the first paint is right. */
  initialCollapsed: boolean;
};

/**
 * App sidebar, shown signed in and signed out; links come from navFor(user).
 * Collapses to an icons-only rail (preference kept in a cookie); below `md` it is
 * always the rail.
 */
export function Sidebar({ initialCollapsed }: Props) {
  const pathname = usePathname();
  const user = useAppSelector((s) => s.auth.user);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const items = navFor(user);
  // Staff have no home page ("/" redirects them), so the logo goes to their landing page.
  const logoHref = user && isStaff(user.role) ? homeFor(user.role) : ROUTES.home;

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    writeSidebarCollapsed(next);
  }

  // Labels stay in the accessibility tree when hidden visually.
  const labelClass = collapsed ? "sr-only" : "sr-only md:not-sr-only";

  return (
    <aside
      id="app-sidebar"
      data-collapsed={collapsed}
      className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-zinc-800 bg-zinc-900/40 transition-[width] duration-200 ${
        collapsed ? "w-16" : "w-16 md:w-60"
      }`}
    >
      <div className="flex h-14 items-center border-b border-zinc-800 px-3">
        <Link
          href={logoHref}
          className="flex min-w-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400"
        >
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-md bg-emerald-600 text-sm font-bold"
          >
            TC
          </span>
          <span className={`${labelClass} truncate font-semibold`}>Test Casino</span>
        </Link>
      </div>

      {items.length > 0 && (
        <nav aria-label="Main" className="flex-1 overflow-y-auto p-3">
          <ul className="flex flex-col gap-1">
            {items.map(({ href, label, icon: ItemIcon }) => {
              const active = isActivePath(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    title={collapsed ? label : undefined}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-10 items-center gap-3 rounded-md px-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400 ${
                      active
                        ? "bg-zinc-800 text-zinc-50"
                        : "text-zinc-300 hover:bg-zinc-800/60 hover:text-zinc-50"
                    }`}
                  >
                    <ItemIcon />
                    <span className={`${labelClass} truncate`}>{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <div className="mt-auto hidden border-t border-zinc-800 p-3 md:block">
        <button
          type="button"
          onClick={toggle}
          aria-controls="app-sidebar"
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-sm text-zinc-400 transition-colors hover:bg-zinc-800/60 hover:text-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400"
        >
          <SidebarToggleIcon />
          {!collapsed && <span aria-hidden="true">Collapse</span>}
        </button>
      </div>
    </aside>
  );
}
