import type { ReactNode } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

/** Page frame for every route: sidebar + (header, main content, footer). */
export function AppShell({
  sidebarCollapsed,
  children,
}: {
  sidebarCollapsed: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1">
      <Sidebar initialCollapsed={sidebarCollapsed} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex flex-1 flex-col">{children}</main>
        <Footer />
      </div>
    </div>
  );
}
