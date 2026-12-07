import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sidebar } from "@/components/layout/Sidebar";
import { SIDEBAR_COOKIE } from "@/components/layout/sidebar-pref";
import { renderWithStore } from "@/test/render";
import type { PublicUser } from "@/services/auth.service";

let pathname = "/";
jest.mock("next/navigation", () => ({
  usePathname: () => pathname,
}));

const player: PublicUser = { id: "u1", email: "p@b.co", role: "PLAYER", createdAt: "", mustChangePassword: false };
const admin: PublicUser = { ...player, id: "u2", email: "a@b.co", role: "ADMIN" };

describe("Sidebar", () => {
  beforeEach(() => {
    pathname = "/";
    document.cookie = `${SIDEBAR_COOKIE}=; Path=/; Max-Age=0`;
  });

  it("shows pre-login links when signed out", () => {
    renderWithStore(<Sidebar initialCollapsed={false} />);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Lobby" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Account" })).not.toBeInTheDocument();
  });

  it("shows player links and marks the current page", () => {
    pathname = "/lobby";
    renderWithStore(<Sidebar initialCollapsed={false} />, { user: player });
    expect(screen.getByRole("link", { name: "Lobby" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Account" })).not.toHaveAttribute("aria-current");
    expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument();
  });

  it("shows staff links instead of the lobby", () => {
    pathname = "/admin/users";
    renderWithStore(<Sidebar initialCollapsed={false} />, { user: admin });
    expect(screen.getByRole("link", { name: "Users" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Lobby" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Home" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Test Casino" })).toHaveAttribute("href", "/admin/users");
  });

  it("hides navigation while a password change is pending", () => {
    renderWithStore(<Sidebar initialCollapsed={false} />, { user: { ...admin, mustChangePassword: true } });
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("toggles to icons only, keeps link names accessible, and saves the preference", async () => {
    const u = userEvent.setup();
    renderWithStore(<Sidebar initialCollapsed={false} />, { user: player });

    const toggle = screen.getByRole("button", { name: "Collapse sidebar" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await u.click(toggle);

    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("complementary")).toHaveAttribute("data-collapsed", "true");
    expect(screen.getByRole("link", { name: "Lobby" })).toHaveAttribute("title", "Lobby");
    expect(document.cookie).toContain(`${SIDEBAR_COOKIE}=1`);

    await u.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(document.cookie).toContain(`${SIDEBAR_COOKIE}=0`);
  });

  it("starts collapsed from the saved preference", () => {
    renderWithStore(<Sidebar initialCollapsed />);
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });
});
