"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import { makeStore } from "@/store";
import { sessionHydrated } from "@/store/slices/authSlice";
import type { PublicUser } from "@/services/auth.service";

/**
 * Creates the store once per browser tab, preloaded with the server-rendered user.
 * When the server user changes (router.refresh() after login/logout/refresh),
 * the store is brought back in sync.
 */
export function StoreProvider({
  initialUser,
  children,
}: {
  initialUser: PublicUser | null;
  children: ReactNode;
}) {
  const [store] = useState(() => makeStore(initialUser));

  const serverUserId = initialUser?.id ?? null;
  useEffect(() => {
    if ((store.getState().auth.user?.id ?? null) !== serverUserId) {
      store.dispatch(sessionHydrated(initialUser));
    }
    // initialUser identity changes every render; the id is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, serverUserId]);

  return <Provider store={store}>{children}</Provider>;
}
