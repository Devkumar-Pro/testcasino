import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { getCurrentUserOrNull, isStaff, toClientUser } from "@/lib/auth/dal";
import { getPlayerThemeCssOrNull } from "@/lib/themes/themes";
import { StoreProvider } from "@/store/StoreProvider";
import { AuthSync } from "@/components/auth/AuthSync";
import { AppShell } from "@/components/layout/AppShell";
import { parseSidebarCollapsed, SIDEBAR_COOKIE } from "@/components/layout/sidebar-pref";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Test Casino",
  description: "Test Casino",
};

/**
 * Every page renders per request: the nonce-based CSP from proxy.ts can only be
 * applied at request time (a prerendered static shell would carry no nonce).
 */
export const instant = false;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  const user = toClientUser(await getCurrentUserOrNull());
  const sidebarCollapsed = parseSidebarCollapsed((await cookies()).get(SIDEBAR_COOKIE)?.value);
  // Players and visitors see the active theme; staff pages keep the default look.
  // Auth changes call router.refresh(), which re-renders this layout with the right theme.
  const themeCss = user && isStaff(user.role) ? null : await getPlayerThemeCssOrNull();
  // The CSP allows inline styles only with this request's nonce (set by proxy.ts).
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/* themeCss is built only from validated #rrggbb values (lib/themes/css.ts). */}
      <head>{themeCss && <style nonce={nonce}>{themeCss}</style>}</head>
      <body className="flex min-h-full flex-col bg-zinc-950 text-zinc-100">
        <StoreProvider initialUser={user}>
          <AuthSync />
          <AppShell sidebarCollapsed={sidebarCollapsed}>{children}</AppShell>
        </StoreProvider>
      </body>
    </html>
  );
}
