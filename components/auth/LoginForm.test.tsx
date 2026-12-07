import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "@/components/auth/LoginForm";
import { renderWithStore } from "@/test/render";
import { authService } from "@/services/auth.service";

const replace = jest.fn();
const refresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh, push: jest.fn() }),
}));

jest.mock("@/services/auth.service", () => ({
  authService: { login: jest.fn() },
}));
const login = jest.mocked(authService.login);

const user = { id: "u1", email: "a@b.co", role: "PLAYER" as const, createdAt: "", mustChangePassword: false };

async function fillAndSubmit(email: string, password: string) {
  const u = userEvent.setup();
  if (email) await u.type(screen.getByLabelText("Email"), email);
  if (password) await u.type(screen.getByLabelText("Password"), password);
  await u.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("LoginForm", () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("uses the right autocomplete hints and input types", () => {
    renderWithStore(<LoginForm />);
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
  });

  it("falls back to POST, so a pre-hydration submit never puts the password in the URL", () => {
    renderWithStore(<LoginForm />);
    expect(screen.getByRole("form", { name: "Sign in" })).toHaveAttribute("method", "post");
  });

  it("validates on the client without calling the API", async () => {
    renderWithStore(<LoginForm />);
    await fillAndSubmit("not-an-email", "");
    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(login).not.toHaveBeenCalled();
  });

  it("signs in and redirects to a safe ?next path", async () => {
    login.mockResolvedValue(user);
    renderWithStore(<LoginForm next="/account" />);
    await fillAndSubmit("A@B.co ", "correct horse");

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/account"));
    expect(login).toHaveBeenCalledWith({ email: "a@b.co", password: "correct horse" });
    expect(refresh).toHaveBeenCalled();
  });

  it("ignores an open-redirect ?next and goes to the lobby", async () => {
    login.mockResolvedValue(user);
    renderWithStore(<LoginForm next="https://evil.example" />);
    await fillAndSubmit("a@b.co", "pw");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/lobby"));
  });

  it("shows a generic error and clears the password on failure", async () => {
    login.mockRejectedValue(
      Object.assign(new Error("401"), {
        isAxiosError: true,
        response: { status: 401, data: { error: { code: "INVALID_CREDENTIALS" } }, headers: {} },
      }),
    );
    renderWithStore(<LoginForm />);
    await fillAndSubmit("a@b.co", "wrong-password");

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(replace).not.toHaveBeenCalled();
  });
});
