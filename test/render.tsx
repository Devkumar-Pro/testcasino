import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { makeStore } from "@/store";
import type { PublicUser } from "@/services/auth.service";

/** Render with a fresh Redux store. */
export function renderWithStore(ui: ReactElement, { user = null }: { user?: PublicUser | null } = {}) {
  const store = makeStore(user);
  return { store, ...render(<Provider store={store}>{ui}</Provider>) };
}
