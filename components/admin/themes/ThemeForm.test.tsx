import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithStore } from "@/test/render";
import { ThemeForm } from "@/components/admin/themes/ThemeForm";
import type { AdminTheme } from "@/services/theme.service";

const create = jest.fn();
const update = jest.fn();
jest.mock("@/services/theme.service", () => ({
  themeService: {
    create: (...a: unknown[]) => create(...a),
    update: (...a: unknown[]) => update(...a),
  },
}));

const light: AdminTheme = {
  id: "00000000-0000-4000-8000-000000000002",
  name: "Light",
  background: "#ffffff",
  foreground: "#09090b",
  accent: "#047857",
  isBuiltIn: true,
  isActive: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

beforeEach(() => {
  create.mockReset();
  update.mockReset();
});

describe("ThemeForm", () => {
  it("duplicates a theme and creates it with normalized values", async () => {
    const onDone = jest.fn();
    create.mockResolvedValue({ ...light, id: "new", name: "Light copy", isBuiltIn: false });
    renderWithStore(<ThemeForm startFrom={light} onDone={onDone} />);

    expect(screen.getByLabelText("Name")).toHaveValue("Light copy");
    await userEvent.click(screen.getByRole("button", { name: "Create theme" }));

    expect(create).toHaveBeenCalledWith({
      name: "Light copy",
      background: "#ffffff",
      foreground: "#09090b",
      accent: "#047857",
    });
    expect(onDone).toHaveBeenCalled();
  });

  it("shows failing readability checks and doesn't submit an unreadable theme", async () => {
    renderWithStore(<ThemeForm startFrom={light} onDone={jest.fn()} />);
    const text = screen.getByLabelText("Text");
    await userEvent.clear(text);
    await userEvent.type(text, "#eeeeee");

    expect(screen.getByRole("list", { name: "Readability checks" })).toHaveTextContent("✗ needs 7:1");
    await userEvent.click(screen.getByRole("button", { name: "Create theme" }));
    expect(screen.getByText(/Text on background is .* needs at least 7:1/)).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it("asks for a valid hex color", async () => {
    renderWithStore(<ThemeForm startFrom={light} onDone={jest.fn()} />);
    const accent = screen.getByLabelText("Accent");
    await userEvent.clear(accent);
    await userEvent.type(accent, "green");
    await userEvent.click(screen.getByRole("button", { name: "Create theme" }));

    expect(screen.getByText("Use a hex color like #1a2b3c")).toBeInTheDocument();
    expect(screen.getByText("Enter valid colors to see a preview")).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });
});
