import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserOrNull } from "@/lib/auth/dal";
import { homeFor, ROUTES } from "@/lib/auth/routes";
import { isStaff } from "@/lib/auth/roles";
import { getHomeBannersOrEmpty } from "@/lib/banners/banners";
import { BannerCarousel } from "@/components/banners/BannerCarousel";

// Reads the session before rendering so it can redirect; a root-layout `instant = false`
// does not cover navigations between sibling pages.
export const instant = false;

export default async function Home() {
  const user = await getCurrentUserOrNull();
  // The home page is for visitors and players; staff land in the admin area.
  if (user && isStaff(user.role)) redirect(homeFor(user.role));
  // Same page with or without a session; signed-in and signed-out visitors can get different banners.
  const banners = await getHomeBannersOrEmpty(user !== null);

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
      {banners.length > 0 && <BannerCarousel banners={banners} />}
      <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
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
      </div>
    </div>
  );
}
