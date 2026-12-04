import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Sign in · Test Casino" };

// Reads the session (or request params) before rendering so it can 404/redirect; a
// root-layout `instant = false` does not cover navigations between sibling pages.
export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  // Validated again with safeNextPath before any redirect.
  const nextPath = typeof next === "string" ? next : undefined;

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">Sign in</h1>
      <LoginForm next={nextPath} />
    </>
  );
}
