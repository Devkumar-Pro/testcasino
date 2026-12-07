"use client";

import type { CSSProperties } from "react";
import type { ThemeColors } from "@/lib/themes/constants";
import { themeCssVars } from "@/lib/themes/css";

/**
 * A small mock of the player site drawn with the theme's colors. The variables are set
 * on this element's style (applied by React through the CSSOM, which the CSP allows), so
 * the same Tailwind classes the real pages use render in the previewed theme.
 * Only rendered client-side, after the theme list loads.
 */
export function ThemePreview({ colors, compact = false }: { colors: ThemeColors; compact?: boolean }) {
  const vars = themeCssVars(colors);
  if (!vars) {
    return (
      <div className="flex items-center justify-center rounded-md border border-dashed border-zinc-700 p-4 text-xs text-zinc-500">
        Enter valid colors to see a preview
      </div>
    );
  }
  const style: CSSProperties = vars;

  if (compact) {
    return (
      <div
        aria-hidden="true"
        style={style}
        className="flex h-14 w-24 shrink-0 flex-col justify-between rounded-md border border-zinc-800 bg-zinc-950 p-2"
      >
        <span className="h-1.5 w-12 rounded-full bg-zinc-100" />
        <span className="h-1.5 w-8 rounded-full bg-zinc-500" />
        <span className="h-3 w-10 rounded bg-emerald-600" />
      </div>
    );
  }

  return (
    <div
      style={style}
      className="flex flex-col gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-4 text-zinc-100"
      role="group"
      aria-label="Theme preview"
    >
      <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
        <span className="font-semibold">Test Casino</span>
        <span className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white">Sign in</span>
      </div>
      <div className="flex flex-col gap-2 rounded-md border border-zinc-800 bg-zinc-900 p-3">
        <span className="text-sm font-medium text-zinc-200">Welcome back</span>
        <span className="text-xs text-zinc-400">Muted text, like hints and descriptions.</span>
        <span className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-500">
          Input placeholder
        </span>
        <div className="flex flex-wrap gap-2 pt-1">
          <span className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white">Primary</span>
          <span className="rounded-md border border-zinc-600 px-3 py-1 text-xs font-medium">Secondary</span>
          <span className="rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white">Danger</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <span className="text-emerald-400">Published</span>
        <span className="text-red-400">Field error</span>
        <span className="text-amber-300">Warning</span>
      </div>
      <span className="rounded-md border border-red-700 bg-red-950/50 px-2 py-1 text-xs text-red-200">
        Alert message
      </span>
    </div>
  );
}
