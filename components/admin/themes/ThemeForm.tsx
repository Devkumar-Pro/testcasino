"use client";

import { useState, type FormEvent } from "react";
import { themeSchema } from "@/lib/validation/theme";
import { contrastChecks, formatRatio, isHexColor } from "@/lib/themes/color";
import {
  MAX_THEME_NAME_LENGTH,
  THEME_COLOR_FIELDS,
  THEME_COLOR_HINTS,
  THEME_COLOR_LABELS,
  type ThemeColorField,
  type ThemeColors,
} from "@/lib/themes/constants";
import { toApiError } from "@/lib/api/errors";
import { themeService, type AdminTheme } from "@/services/theme.service";
import { useAppDispatch } from "@/store/hooks";
import { themeSaved } from "@/store/slices/adminThemesSlice";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { Alert } from "@/components/ui/Alert";
import {
  formErrorMessage,
  serverFieldErrors,
  zodFieldErrors,
  type FieldErrors,
} from "@/components/auth/form-utils";
import { ColorField } from "@/components/admin/themes/ColorField";
import { ThemePreview } from "@/components/admin/themes/ThemePreview";

type Props =
  /** Editing a custom theme. Remount (key) the form to switch themes. */
  | { theme: AdminTheme; startFrom?: never; onDone: () => void }
  /** Creating, optionally starting from another theme's colors. */
  | { theme?: never; startFrom?: AdminTheme; onDone: () => void };

const DEFAULT_COLORS: ThemeColors = { background: "#0f172a", foreground: "#f8fafc", accent: "#2563eb" };

function initialName(theme?: AdminTheme, startFrom?: AdminTheme): string {
  if (theme) return theme.name;
  if (startFrom) return `${startFrom.name} copy`.slice(0, MAX_THEME_NAME_LENGTH);
  return "";
}

export function ThemeForm({ theme, startFrom, onDone }: Props) {
  const dispatch = useAppDispatch();
  const editing = theme !== undefined;
  const source = theme ?? startFrom;

  const [name, setName] = useState(() => initialName(theme, startFrom));
  const [colors, setColors] = useState<ThemeColors>(() =>
    source
      ? { background: source.background, foreground: source.foreground, accent: source.accent }
      : DEFAULT_COLORS,
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Derived on every render: what the preview and live contrast checks use.
  const normalized: ThemeColors = {
    background: colors.background.trim().toLowerCase(),
    foreground: colors.foreground.trim().toLowerCase(),
    accent: colors.accent.trim().toLowerCase(),
  };
  const allValid = THEME_COLOR_FIELDS.every((f) => isHexColor(normalized[f]));
  const checks = allValid ? contrastChecks(normalized) : [];

  const setColor = (field: ThemeColorField) => (value: string) =>
    setColors((prev) => ({ ...prev, [field]: value }));

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);

    const parsed = themeSchema.safeParse({ name, ...colors });
    setFieldErrors(parsed.success ? {} : zodFieldErrors(parsed.error));
    if (!parsed.success) return;

    setPending(true);
    try {
      const saved = theme
        ? await themeService.update(theme.id, parsed.data)
        : await themeService.create(parsed.data);
      dispatch(themeSaved(saved));
      onDone();
    } catch (err) {
      const apiError = toApiError(err);
      setFieldErrors(serverFieldErrors(apiError));
      setFormError(formErrorMessage(apiError));
    } finally {
      setPending(false);
    }
  }

  const headingId = editing ? "edit-theme-heading" : "new-theme-heading";

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 rounded-lg border border-zinc-800 p-4">
      <h2 id={headingId} className="text-lg font-semibold">
        {editing ? `Edit theme` : startFrom ? `New theme from ${startFrom.name}` : "New theme"}
      </h2>

      {formError && <Alert>{formError}</Alert>}

      <form onSubmit={onSubmit} noValidate className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <TextField
            label="Name"
            required
            maxLength={MAX_THEME_NAME_LENGTH}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErrors.name}
          />
          {THEME_COLOR_FIELDS.map((field) => (
            <ColorField
              key={field}
              label={THEME_COLOR_LABELS[field]}
              hint={THEME_COLOR_HINTS[field]}
              value={colors[field]}
              onChange={setColor(field)}
              error={fieldErrors[field]}
            />
          ))}
          <div className="flex gap-2">
            <Button type="submit" loading={pending}>
              {editing ? "Save changes" : "Create theme"}
            </Button>
            <Button variant="secondary" onClick={onDone} disabled={pending}>
              Cancel
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <ThemePreview colors={normalized} />
          {checks.length > 0 && (
            <ul aria-label="Readability checks" className="flex flex-col gap-1 text-xs">
              {checks.map((check) => {
                const passes = check.ratio >= check.min;
                return (
                  <li key={check.key} className="flex justify-between gap-2">
                    <span className="text-zinc-400">{check.label}</span>
                    <span className={passes ? "text-emerald-400" : "text-red-400"}>
                      {formatRatio(check.ratio)} {passes ? "✓ passes" : `✗ needs ${check.min}:1`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </form>
    </section>
  );
}
