"use client";

import { useEffect, useState } from "react";
import { AUDIENCE_LABELS } from "@/lib/banners/constants";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { deleteBanner, fetchBanners, updateBannerFields } from "@/store/slices/adminBannersSlice";
import type { AdminBanner } from "@/services/banner.service";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { BannerForm } from "@/components/admin/banners/BannerForm";

type FormMode = { kind: "create" } | { kind: "edit"; id: string } | null;

/** Staff-only banner list (the page and the API both check the role). */
export function AdminBannersPanel() {
  const dispatch = useAppDispatch();
  const { items, loading, loaded, busy, error } = useAppSelector((s) => s.adminBanners);
  const [mode, setMode] = useState<FormMode>(null);

  useEffect(() => {
    dispatch(fetchBanners());
  }, [dispatch]);

  // Derived, not stored: the form always edits the latest copy from the store.
  const editing = mode?.kind === "edit" ? items.find((b) => b.id === mode.id) : undefined;

  function remove(banner: AdminBanner) {
    if (!window.confirm(`Delete the banner "${banner.title}"? This can't be undone.`)) return;
    if (mode?.kind === "edit" && mode.id === banner.id) setMode(null);
    dispatch(deleteBanner(banner.id));
  }

  return (
    <div className="flex flex-col gap-6">
      {mode?.kind === "create" && <BannerForm key="create" onDone={() => setMode(null)} />}
      {editing && <BannerForm key={editing.id} banner={editing} onDone={() => setMode(null)} />}

      <section aria-labelledby="banners-heading" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="banners-heading" className="text-lg font-semibold">
            All banners
          </h2>
          {mode === null && <Button onClick={() => setMode({ kind: "create" })}>New banner</Button>}
        </div>

        {error && <Alert>{error.message}</Alert>}

        {loading && !loaded && (
          <p role="status" className="text-sm text-zinc-400">
            Loading banners…
          </p>
        )}

        {loaded && items.length === 0 && (
          <p className="rounded-md border border-dashed border-zinc-700 px-4 py-8 text-center text-sm text-zinc-400">
            No banners yet. Create one to show it on the home page.
          </p>
        )}

        <ul className="flex flex-col gap-3">
          {items.map((banner) => {
            const isBusy = busy.includes(banner.id);
            return (
              <li
                key={banner.id}
                className="flex flex-col gap-3 rounded-lg border border-zinc-800 p-3 sm:flex-row sm:items-center"
              >
                <div className="flex shrink-0 gap-2">
                  {/* Same-origin API images (staff may preview unpublished ones). */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={banner.desktopImageUrl}
                    alt=""
                    loading="lazy"
                    className="aspect-[3/1] w-36 rounded border border-zinc-800 object-cover"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={banner.mobileImageUrl}
                    alt=""
                    loading="lazy"
                    className="aspect-[4/3] w-16 rounded border border-zinc-800 object-cover"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="truncate font-medium">{banner.title}</p>
                  <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
                    {banner.isActive ? (
                      <span className="text-emerald-400">Published</span>
                    ) : (
                      <span className="text-zinc-500">Hidden</span>
                    )}
                    <span>{AUDIENCE_LABELS[banner.audience]}</span>
                    <span>Order {banner.sortOrder}</span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    disabled={isBusy}
                    onClick={() => setMode({ kind: "edit", id: banner.id })}
                    aria-label={`Edit ${banner.title}`}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="secondary"
                    loading={isBusy}
                    onClick={() =>
                      dispatch(updateBannerFields({ id: banner.id, fields: { isActive: !banner.isActive } }))
                    }
                    aria-label={`${banner.isActive ? "Hide" : "Publish"} ${banner.title}`}
                  >
                    {banner.isActive ? "Hide" : "Publish"}
                  </Button>
                  <Button
                    variant="danger"
                    disabled={isBusy}
                    onClick={() => remove(banner)}
                    aria-label={`Delete ${banner.title}`}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
