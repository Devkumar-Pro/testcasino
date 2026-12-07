"use client";

import { useId } from "react";
import { isHexColor } from "@/lib/themes/color";

type Props = {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
};

/**
 * A color picker paired with a hex text box. The text box is the labelled control (so
 * keyboard and screen-reader users can type a value); the picker mirrors it.
 */
export function ColorField({ label, hint, value, onChange, error }: Props) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = error ? `${id}-error` : undefined;
  const normalized = value.trim().toLowerCase();
  // <input type="color"> only accepts a full #rrggbb; keep it on black while the text is invalid.
  const pickerValue = isHexColor(normalized) ? normalized : "#000000";

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-zinc-200">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={pickerValue}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label} color picker`}
          className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-zinc-700 bg-zinc-900 p-1"
        />
        <input
          id={id}
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={7}
          placeholder="#000000"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(" ")}
          className={`w-full min-w-0 rounded-md border bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-2 focus:outline-emerald-500 ${
            error ? "border-red-500" : "border-zinc-700"
          }`}
        />
      </div>
      <p id={hintId} className="text-xs text-zinc-400">
        {hint}
      </p>
      {error && (
        <p id={errorId} className="text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
