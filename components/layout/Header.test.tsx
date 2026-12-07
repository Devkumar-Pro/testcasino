import { screen } from "@testing-library/react";
import { Header } from "@/components/layout/Header";
import { renderWithStore } from "@/test/render";
import type { PublicUser } from "@/services/auth.service";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }),
}));

const user: PublicUser = { id: "u1", email: "p@b.co", role: "SUPER_ADMIN", createdAt: "", mustChangePassword: false };

describe("Header", () => {
  it("offers sign in and registration when signed out", () => {
    renderWithStore(<Header />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/register");
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });

  it("shows the account and sign out when signed in", () => {
    renderWithStore(<Header />, { user });
    expect(screen.getByText("p@b.co")).toBeInTheDocument();
    expect(screen.getByText("Super admin")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
  });
});
