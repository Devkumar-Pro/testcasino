"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { subscribeAuthEvents } from "@/lib/auth/client/broadcast";
import { onPasswordChangeRequired, onSessionExpired } from "@/lib/api/http";
import { isProtectedPath, loginPathWithNext, ROUTES } from "@/lib/auth/routes";
import { useAppDispatch } from "@/store/hooks";
import { signedOut } from "@/store/slices/authSlice";

/**
 * Keeps this tab consistent with the session:
 * - another tab logged in/out → re-render from the server;
 * - an API call found the session expired → clear state and go to login;
 * - page restored from the back/forward cache → reload protected pages so a
 *   signed-out user can't see a stale snapshot via the Back button.
 */
export function AuthSync() {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();

  useEffect(() => {
    const unsubscribeEvents = subscribeAuthEvents((event) => {
      if (event.type === "logged-out") {
        dispatch(signedOut());
        router.refresh();
      } else if (event.type === "logged-in") {
        router.refresh();
      }
    });

    const unsubscribeExpired = onSessionExpired(() => {
      dispatch(signedOut());
      router.replace(loginPathWithNext(window.location.pathname));
    });

    const unsubscribePassword = onPasswordChangeRequired(() => {
      router.replace(ROUTES.changePassword);
    });

    return () => {
      unsubscribeEvents();
      unsubscribeExpired();
      unsubscribePassword();
    };
  }, [dispatch, router]);

  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted && isProtectedPath(pathname)) window.location.reload();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [pathname]);

  return null;
}
