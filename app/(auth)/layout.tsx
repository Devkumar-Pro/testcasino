import { redirect } from "next/navigation";
import { getCurrentUserOrNull } from "@/lib/auth/dal";
import { homeFor, ROUTES } from "@/lib/auth/routes";

/** Sign-in/up pages. Already signed-in users are sent to the app. */
export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUserOrNull();
  if (user) redirect(user.mustChangePassword ? ROUTES.changePassword : homeFor(user.role));

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 shadow-lg">
        {children}
      </div>
    </main>
  );
}
