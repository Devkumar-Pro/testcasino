import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { connection } from "next/server";
import { getCurrentUserOrNull, toClientUser } from "@/lib/auth/dal";
import { StoreProvider } from "@/store/StoreProvider";
import { AuthSync } from "@/components/auth/AuthSync";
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

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-zinc-950 text-zinc-100">
        <StoreProvider initialUser={user}>
          <AuthSync />
          {children}
        </StoreProvider>
      </body>
    </html>
  );
}
