"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ROUTES } from "@/lib/auth/routes";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchSessions, revokeDeviceSession } from "@/store/slices/sessionsSlice";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { describeUserAgent } from "@/components/account/user-agent";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function SessionsList() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { items, loading, loaded, revoking, error } = useAppSelector((s) => s.sessions);

  useEffect(() => {
    dispatch(fetchSessions());
  }, [dispatch]);

  async function revoke(id: string) {
    const result = await dispatch(revokeDeviceSession(id));
    if (revokeDeviceSession.fulfilled.match(result) && result.payload.current) {
      router.replace(ROUTES.login);
      router.refresh();
    }
  }

  if (!loaded && loading) {
    return <p role="status" className="text-sm text-zinc-400">Loading devices…</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert>{error.message}</Alert>}
      {loaded && items.length === 0 && (
        <p className="text-sm text-zinc-400">No active sessions.</p>
      )}
      <ul className="flex flex-col divide-y divide-zinc-800 rounded-md border border-zinc-800">
        {items.map((session) => (
          <li key={session.id} className="flex items-center justify-between gap-4 p-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-zinc-100">
                {describeUserAgent(session.userAgent)}
                {session.current && (
                  <span className="ml-2 rounded bg-emerald-900 px-2 py-0.5 text-xs text-emerald-300">
                    This device
                  </span>
                )}
              </p>
              <p className="text-xs text-zinc-400">
                Last active {dateFormat.format(new Date(session.lastUsedAt))}
                {session.ip ? ` · ${session.ip}` : ""}
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={() => revoke(session.id)}
              loading={revoking.includes(session.id)}
              aria-label={session.current ? "Sign out this device" : "Sign out device"}
            >
              {session.current ? "Sign out" : "Revoke"}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
