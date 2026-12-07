"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { BANNER_IMAGE_TYPES } from "@/lib/banners/constants";

export type ImageSelection = { file: File; url: string } | null;

/** Holds a chosen file and its object-URL preview; revokes URLs on change and unmount. */
export function useImageSelection() {
  const [selection, setSelection] = useState<ImageSelection>(null);
  const urlRef = useRef<string | null>(null);

  const select = useCallback((file: File | null) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const next = file ? { file, url: URL.createObjectURL(file) } : null;
    urlRef.current = next?.url ?? null;
    setSelection(next);
  }, []);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  return [selection, select] as const;
}

type Props = {
  label: string;
  hint: string;
  /** Aspect ratio class for the preview, matching how the image is shown on the home page. */
  aspectClass: string;
  selection: ImageSelection;
  onSelect: (file: File | null) => void;
  /** The saved image, when editing. */
  currentUrl?: string;
  error?: string;
};

/** Labelled file input with a preview of the chosen (or current) image. */
export function ImageField({ label, hint, aspectClass, selection, onSelect, currentUrl, error }: Props) {
  const id = useId();
  const previewUrl = selection?.url ?? currentUrl;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-zinc-200">
        {label}
      </label>
      <div className={`overflow-hidden rounded-md border border-zinc-700 bg-zinc-900 ${aspectClass}`}>
        {previewUrl ? (
          // Same-origin API / blob URL; next/image optimization isn't useful for a local preview.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt={`${label} preview`} className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-xs text-zinc-500">No image</div>
        )}
      </div>
      <input
        id={id}
        type="file"
        accept={BANNER_IMAGE_TYPES.join(",")}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
        onChange={(e) => onSelect(e.target.files?.[0] ?? null)}
        className="text-sm text-zinc-300 file:mr-3 file:rounded-md file:border file:border-zinc-600 file:bg-transparent file:px-3 file:py-1.5 file:text-sm file:text-zinc-100 hover:file:bg-zinc-800"
      />
      <p id={`${id}-hint`} className="text-xs text-zinc-400">
        {hint} JPEG, PNG or WebP, up to 2 MB.
      </p>
      {error && (
        <p id={`${id}-error`} className="text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
