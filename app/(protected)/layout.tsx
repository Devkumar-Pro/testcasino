import { getCurrentUser } from "@/lib/auth/dal";
import { SessionRestore } from "@/components/auth/SessionRestore";

/**
 * Gate for signed-in pages (the app shell comes from the root layout). This is a UX
 * boundary, not the security boundary: layouts are not re-rendered on every client
 * navigation, so every API route and every page checks the session itself
 * (DAL / getPageUser).
 */
export default async function ProtectedLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  if (!user) return <SessionRestore />;

  return <div className="flex flex-1 flex-col p-6">{children}</div>;
}
