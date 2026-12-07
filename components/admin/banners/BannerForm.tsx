"use client";

import { useState, type FormEvent } from "react";
import { createBannerSchema } from "@/lib/validation/banner";
import {
  AUDIENCE_LABELS,
  BANNER_AUDIENCES,
  BANNER_IMAGE_FIELDS,
  BANNER_IMAGE_HINTS,
  BANNER_IMAGE_TYPES,
  MAX_BANNER_IMAGE_BYTES,
  MAX_SORT_ORDER,
  type BannerAudience,
} from "@/lib/banners/constants";
import { toApiError } from "@/lib/api/errors";
import { bannerService, type AdminBanner, type BannerFields } from "@/services/banner.service";
import { useAppDispatch } from "@/store/hooks";
import { bannerSaved } from "@/store/slices/adminBannersSlice";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { Alert } from "@/components/ui/Alert";
import {
  formErrorMessage,
  serverFieldErrors,
  zodFieldErrors,
  type FieldErrors,
} from "@/components/auth/form-utils";
import { ImageField, useImageSelection } from "@/components/admin/banners/ImageField";

/** Client-side checks for a quick message; the server re-checks the real file contents. */
function imageError(file: File | undefined, required: boolean): string | undefined {
  if (!file) return required ? "Choose an image" : undefined;
  if (!(BANNER_IMAGE_TYPES as readonly string[]).includes(file.type)) return "Use a JPEG, PNG or WebP image";
  if (file.size > MAX_BANNER_IMAGE_BYTES) return "Image must be 2 MB or smaller";
  return undefined;
}

type Props = {
  /** Present when editing. Remount (key) the form to switch banners. */
  banner?: AdminBanner;
  onDone: () => void;
};

export function BannerForm({ banner, onDone }: Props) {
  const dispatch = useAppDispatch();
  const editing = banner !== undefined;

  const [title, setTitle] = useState(banner?.title ?? "");
  const [description, setDescription] = useState(banner?.description ?? "");
  const [ctaLabel, setCtaLabel] = useState(banner?.ctaLabel ?? "");
  const [ctaUrl, setCtaUrl] = useState(banner?.ctaUrl ?? "");
  const [audience, setAudience] = useState<BannerAudience>(banner?.audience ?? "EVERYONE");
  const [isActive, setIsActive] = useState(banner?.isActive ?? true);
  const [sortOrder, setSortOrder] = useState(String(banner?.sortOrder ?? 0));
  const [desktop, selectDesktop] = useImageSelection();
  const [mobile, selectMobile] = useImageSelection();

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);

    const parsed = createBannerSchema.safeParse({
      title,
      description,
      ctaLabel,
      ctaUrl,
      audience,
      isActive: String(isActive),
      sortOrder,
    });
    const errors: FieldErrors = parsed.success ? {} : zodFieldErrors(parsed.error);
    const desktopError = imageError(desktop?.file, !editing);
    const mobileError = imageError(mobile?.file, !editing);
    if (desktopError) errors[BANNER_IMAGE_FIELDS.desktop] = desktopError;
    if (mobileError) errors[BANNER_IMAGE_FIELDS.mobile] = mobileError;

    setFieldErrors(errors);
    if (!parsed.success || Object.keys(errors).length > 0) return;

    const fields: BannerFields = {
      ...parsed.data,
      description: parsed.data.description ?? "",
      ctaLabel: parsed.data.ctaLabel ?? "",
      ctaUrl: parsed.data.ctaUrl ?? "",
    };

    setPending(true);
    try {
      let saved: AdminBanner;
      if (banner) {
        saved = await bannerService.update(banner.id, fields, { desktop: desktop?.file, mobile: mobile?.file });
      } else if (desktop && mobile) {
        saved = await bannerService.create(fields, { desktop: desktop.file, mobile: mobile.file });
      } else {
        return; // Unreachable: required images are checked above.
      }
      dispatch(bannerSaved(saved));
      onDone();
    } catch (err) {
      const apiError = toApiError(err);
      setFieldErrors(serverFieldErrors(apiError));
      setFormError(formErrorMessage(apiError));
    } finally {
      setPending(false);
    }
  }

  const headingId = editing ? "edit-banner-heading" : "new-banner-heading";

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 rounded-lg border border-zinc-800 p-4">
      <h2 id={headingId} className="text-lg font-semibold">
        {editing ? "Edit banner" : "New banner"}
      </h2>

      {formError && <Alert>{formError}</Alert>}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
          <ImageField
            label="Desktop image"
            hint={BANNER_IMAGE_HINTS.desktop}
            aspectClass="aspect-[3/1]"
            selection={desktop}
            onSelect={selectDesktop}
            currentUrl={banner?.desktopImageUrl}
            error={fieldErrors[BANNER_IMAGE_FIELDS.desktop]}
          />
          <ImageField
            label="Mobile image"
            hint={BANNER_IMAGE_HINTS.mobile}
            aspectClass="aspect-[4/3]"
            selection={mobile}
            onSelect={selectMobile}
            currentUrl={banner?.mobileImageUrl}
            error={fieldErrors[BANNER_IMAGE_FIELDS.mobile]}
          />
        </div>

        <TextField
          label="Title"
          required
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={fieldErrors.title}
        />

        <div className="flex flex-col gap-1">
          <label htmlFor="banner-description" className="text-sm font-medium text-zinc-200">
            Description <span className="font-normal text-zinc-500">(optional)</span>
          </label>
          <textarea
            id="banner-description"
            rows={3}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={fieldErrors.description ? true : undefined}
            aria-describedby={fieldErrors.description ? "banner-description-error" : undefined}
            className={`rounded-md border bg-zinc-900 px-3 py-2 text-zinc-100 focus:outline-2 focus:outline-emerald-500 ${
              fieldErrors.description ? "border-red-500" : "border-zinc-700"
            }`}
          />
          {fieldErrors.description && (
            <p id="banner-description-error" className="text-xs text-red-400">
              {fieldErrors.description}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Button label (optional)"
            maxLength={40}
            value={ctaLabel}
            onChange={(e) => setCtaLabel(e.target.value)}
            error={fieldErrors.ctaLabel}
          />
          <TextField
            label="Button link (optional)"
            placeholder="/register or https://…"
            maxLength={2048}
            value={ctaUrl}
            onChange={(e) => setCtaUrl(e.target.value)}
            error={fieldErrors.ctaUrl}
            hint="A path on this site, or an https:// link (opens in a new tab)."
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
          <div className="flex flex-col gap-1">
            <label htmlFor="banner-audience" className="text-sm font-medium text-zinc-200">
              Show to
            </label>
            <select
              id="banner-audience"
              value={audience}
              onChange={(e) => setAudience(e.target.value as BannerAudience)}
              className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100"
            >
              {BANNER_AUDIENCES.map((a) => (
                <option key={a} value={a}>
                  {AUDIENCE_LABELS[a]}
                </option>
              ))}
            </select>
          </div>
          <TextField
            label="Display order"
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_SORT_ORDER}
            step={1}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            error={fieldErrors.sortOrder}
            hint="Lower numbers show first."
          />
          <label className="flex items-center gap-2 py-2 text-sm text-zinc-200">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="size-4 accent-emerald-600"
            />
            Published
          </label>
        </div>

        <div className="flex gap-2">
          <Button type="submit" loading={pending}>
            {editing ? "Save changes" : "Create banner"}
          </Button>
          <Button variant="secondary" onClick={onDone} disabled={pending}>
            Cancel
          </Button>
        </div>
      </form>
    </section>
  );
}
