"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { refreshSession } from "@/lib/auth/client/refresh";
import { loginPathWithNext } from "@/lib/auth/routes";

const GIVE_UP_AFTER_MS = 5_000;

/**
 * Rendered by the protected layout when the server found no valid access token.
 * Server components can't set cookies, so the refresh has to run here:
 * refresh → router.refresh() re-renders with the new cookie. If that fails,
 * or the page still isn't authorised afterwards, send the user to login.
 */
export function SessionRestore() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    let giveUp: ReturnType<typeof setTimeout> | undefined;
    const toLogin = () => router.replace(loginPathWithNext(pathname));

    refreshSession().then((ok) => {
      if (cancelled) return;
      if (!ok) return toLogin();
      router.refresh();
      // If still mounted after the refresh, the server didn't accept the session: stop, don't loop.
      giveUp = setTimeout(() => {
        if (!cancelled) toLogin();
      }, GIVE_UP_AFTER_MS);
    });

    return () => {
      cancelled = true;
      if (giveUp) clearTimeout(giveUp);
    };
  }, [pathname, router]);

  return (
    <div role="status" className="flex flex-1 items-center justify-center p-8 text-zinc-400">
      Restoring your session…
    </div>
  );
}
