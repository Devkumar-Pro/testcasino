import Link from "next/link";
import { getCurrentUserOrNull } from "@/lib/auth/dal";
import { ROUTES } from "@/lib/auth/routes";

export default async function Home() {
  const user = await getCurrentUserOrNull();

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">Test Casino</h1>
      <div className="flex gap-3">
        {user ? (
          <Link href={ROUTES.lobby} className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium hover:bg-emerald-500">
            Go to lobby
          </Link>
        ) : (
          <>
            <Link href={ROUTES.login} className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium hover:bg-emerald-500">
              Sign in
            </Link>
            <Link href={ROUTES.register} className="rounded-md border border-zinc-600 px-4 py-2 text-sm font-medium hover:bg-zinc-800">
              Create account
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
