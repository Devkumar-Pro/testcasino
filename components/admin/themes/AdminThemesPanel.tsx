"use client";

import { useEffect, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { activateTheme, deleteTheme, fetchThemes } from "@/store/slices/adminThemesSlice";
import type { AdminTheme } from "@/services/theme.service";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { ThemeForm } from "@/components/admin/themes/ThemeForm";
import { ThemePreview } from "@/components/admin/themes/ThemePreview";

type FormMode = { kind: "create"; fromId?: string } | { kind: "edit"; id: string } | null;

/** Staff-only theme list (the page and the API both check the role). */
export function AdminThemesPanel() {
  const dispatch = useAppDispatch();
  const { items, loading, loaded, busy, error } = useAppSelector((s) => s.adminThemes);
  const [mode, setMode] = useState<FormMode>(null);

  useEffect(() => {
    dispatch(fetchThemes());
  }, [dispatch]);

  // Derived, not stored: the form always works from the latest copy in the store.
  const editing = mode?.kind === "edit" ? items.find((t) => t.id === mode.id) : undefined;
  const startFrom = mode?.kind === "create" && mode.fromId ? items.find((t) => t.id === mode.fromId) : undefined;

  function remove(theme: AdminTheme) {
    if (!window.confirm(`Delete the theme "${theme.name}"? This can't be undone.`)) return;
    if (mode?.kind === "edit" && mode.id === theme.id) setMode(null);
    dispatch(deleteTheme(theme.id));
  }

  function activate(theme: AdminTheme) {
    if (!window.confirm(`Show "${theme.name}" to all players and visitors now?`)) return;
    dispatch(activateTheme(theme.id));
  }

  return (
    <div className="flex flex-col gap-6">
      {mode?.kind === "create" && (
        <ThemeForm key={`create-${mode.fromId ?? "blank"}`} startFrom={startFrom} onDone={() => setMode(null)} />
      )}
      {editing && <ThemeForm key={editing.id} theme={editing} onDone={() => setMode(null)} />}

      <section aria-labelledby="themes-heading" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="themes-heading" className="text-lg font-semibold">
            All themes
          </h2>
          {mode === null && <Button onClick={() => setMode({ kind: "create" })}>New theme</Button>}
        </div>

        {error && <Alert>{error.message}</Alert>}

        {loading && !loaded && (
          <p role="status" className="text-sm text-zinc-400">
            Loading themes…
          </p>
        )}

        {loaded && items.length === 0 && (
          <p className="rounded-md border border-dashed border-zinc-700 px-4 py-8 text-center text-sm text-zinc-400">
            No themes found. Run the database migrations to add the built-in themes.
          </p>
        )}

        <ul className="flex flex-col gap-3">
          {items.map((theme) => {
            const isBusy = busy.includes(theme.id);
            return (
              <li
                key={theme.id}
                className={`flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center ${
                  theme.isActive ? "border-emerald-600" : "border-zinc-800"
                }`}
              >
                <ThemePreview colors={theme} compact />

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="truncate font-medium">{theme.name}</p>
                  <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
                    {theme.isActive && <span className="text-emerald-400">Active for players</span>}
                    <span>{theme.isBuiltIn ? "Built-in" : "Custom"}</span>
                    <span className="font-mono">
                      {theme.background} · {theme.foreground} · {theme.accent}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {!theme.isActive && (
                    <Button loading={isBusy} onClick={() => activate(theme)} aria-label={`Activate ${theme.name}`}>
                      Activate
                    </Button>
                  )}
                  {!theme.isBuiltIn && (
                    <Button
                      variant="secondary"
                      disabled={isBusy}
                      onClick={() => setMode({ kind: "edit", id: theme.id })}
                      aria-label={`Edit ${theme.name}`}
                    >
                      Edit
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    disabled={isBusy}
                    onClick={() => setMode({ kind: "create", fromId: theme.id })}
                    aria-label={`Duplicate ${theme.name}`}
                  >
                    Duplicate
                  </Button>
                  {!theme.isBuiltIn && (
                    <Button
                      variant="danger"
                      disabled={isBusy || theme.isActive}
                      title={theme.isActive ? "Activate another theme before deleting this one" : undefined}
                      onClick={() => remove(theme)}
                      aria-label={`Delete ${theme.name}`}
                    >
                      Delete
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
