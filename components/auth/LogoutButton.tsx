"use client";

import { useRouter } from "next/navigation";
import { ROUTES } from "@/lib/auth/routes";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout } from "@/store/slices/authSlice";
import { Button } from "@/components/ui/Button";

export function LogoutButton({
  scope = "this",
  children = "Sign out",
}: {
  scope?: "this" | "all";
  children?: string;
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const pending = useAppSelector((s) => s.auth.pending);

  async function onClick() {
    await dispatch(logout(scope));
    router.replace(ROUTES.login);
    // Drop server-rendered data for the signed-out user from the router cache.
    router.refresh();
  }

  return (
    <Button variant={scope === "all" ? "danger" : "secondary"} onClick={onClick} loading={pending}>
      {children}
    </Button>
  );
}
