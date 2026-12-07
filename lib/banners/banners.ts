import "server-only";
import { unstable_rethrow } from "next/navigation";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/http/errors";
import { writeAudit } from "@/lib/admin/audit";
import type { Actor } from "@/lib/admin/policy";
import { bannerImageUrl, type BannerAudience } from "@/lib/banners/constants";
import type { ImageUpload } from "@/lib/banners/image";
import { ctaFieldError, type CreateBannerInput, type UpdateBannerInput } from "@/lib/validation/banner";

/** What staff see about a banner. Image bytes are never included, only their URLs. */
export type AdminBannerView = {
  id: string;
  title: string;
  description: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  audience: BannerAudience;
  isActive: boolean;
  sortOrder: number;
  desktopImageUrl: string;
  mobileImageUrl: string;
  createdAt: Date;
  updatedAt: Date;
};

/** What the home page renders. */
export type PublicBannerView = Pick<
  AdminBannerView,
  "id" | "title" | "description" | "ctaLabel" | "ctaUrl" | "desktopImageUrl" | "mobileImageUrl"
>;

const ROW_SELECT = {
  id: true,
  title: true,
  description: true,
  ctaLabel: true,
  ctaUrl: true,
  audience: true,
  isActive: true,
  sortOrder: true,
  desktopImageId: true,
  mobileImageId: true,
  createdAt: true,
  updatedAt: true,
} as const;

type BannerRow = Omit<AdminBannerView, "desktopImageUrl" | "mobileImageUrl"> & {
  desktopImageId: string;
  mobileImageId: string;
};

function toView({ desktopImageId, mobileImageId, ...rest }: BannerRow): AdminBannerView {
  return {
    ...rest,
    desktopImageUrl: bannerImageUrl(desktopImageId),
    mobileImageUrl: bannerImageUrl(mobileImageId),
  };
}

const DISPLAY_ORDER = [{ sortOrder: "asc" as const }, { createdAt: "desc" as const }];
const MAX_ADMIN_BANNERS = 200;
const MAX_HOME_BANNERS = 10;

const notFound = () => new AppError(404, "NOT_FOUND", "Banner not found");

export async function listBannersForAdmin(): Promise<AdminBannerView[]> {
  const rows = await getDb().banner.findMany({
    select: ROW_SELECT,
    orderBy: DISPLAY_ORDER,
    take: MAX_ADMIN_BANNERS,
  });
  return rows.map(toView);
}

export async function createBanner(
  actor: Actor,
  input: CreateBannerInput,
  images: { desktop: ImageUpload; mobile: ImageUpload },
  ip: string,
): Promise<AdminBannerView> {
  const row = await getDb().$transaction(async (tx) => {
    const desktop = await tx.bannerImage.create({ data: images.desktop, select: { id: true } });
    const mobile = await tx.bannerImage.create({ data: images.mobile, select: { id: true } });
    const created = await tx.banner.create({
      data: { ...input, desktopImageId: desktop.id, mobileImageId: mobile.id, createdById: actor.id },
      select: ROW_SELECT,
    });
    await writeAudit(tx, {
      action: "BANNER_CREATED",
      actorId: actor.id,
      metadata: { bannerId: created.id },
      ip,
    });
    return created;
  });
  return toView(row);
}

/**
 * Updates fields and/or replaces images. A replaced image gets a new row (so its URL,
 * cached by browsers, never serves different bytes) and the old row is deleted.
 */
export async function updateBanner(
  actor: Actor,
  id: string,
  input: UpdateBannerInput,
  images: { desktop?: ImageUpload; mobile?: ImageUpload },
  ip: string,
): Promise<AdminBannerView> {
  const row = await getDb().$transaction(async (tx) => {
    const current = await tx.banner.findUnique({ where: { id }, select: ROW_SELECT });
    if (!current) throw notFound();

    // In input, undefined = unchanged and null = cleared: check the CTA pair as it will be saved.
    const label = input.ctaLabel === undefined ? current.ctaLabel : input.ctaLabel;
    const url = input.ctaUrl === undefined ? current.ctaUrl : input.ctaUrl;
    const issue = ctaFieldError(label, url);
    if (issue) throw new AppError(400, "VALIDATION_ERROR", "Invalid request", [issue]);

    const desktop = images.desktop
      ? await tx.bannerImage.create({ data: images.desktop, select: { id: true } })
      : null;
    const mobile = images.mobile
      ? await tx.bannerImage.create({ data: images.mobile, select: { id: true } })
      : null;

    const updated = await tx.banner.update({
      where: { id },
      data: {
        ...input,
        ...(desktop ? { desktopImageId: desktop.id } : {}),
        ...(mobile ? { mobileImageId: mobile.id } : {}),
      },
      select: ROW_SELECT,
    });

    const replaced = [
      ...(desktop ? [current.desktopImageId] : []),
      ...(mobile ? [current.mobileImageId] : []),
    ];
    if (replaced.length > 0) {
      await tx.bannerImage.deleteMany({ where: { id: { in: replaced } } });
    }

    await writeAudit(tx, {
      action: "BANNER_UPDATED",
      actorId: actor.id,
      metadata: {
        bannerId: id,
        fields: Object.keys(input),
        ...(replaced.length > 0
          ? { images: [...(desktop ? ["desktop"] : []), ...(mobile ? ["mobile"] : [])] }
          : {}),
      },
      ip,
    });
    return updated;
  });
  return toView(row);
}

export async function deleteBanner(actor: Actor, id: string, ip: string): Promise<void> {
  await getDb().$transaction(async (tx) => {
    const current = await tx.banner.findUnique({
      where: { id },
      select: { id: true, title: true, desktopImageId: true, mobileImageId: true },
    });
    if (!current) throw notFound();

    await tx.banner.delete({ where: { id } });
    await tx.bannerImage.deleteMany({
      where: { id: { in: [current.desktopImageId, current.mobileImageId] } },
    });
    await writeAudit(tx, {
      action: "BANNER_DELETED",
      actorId: actor.id,
      metadata: { bannerId: id, title: current.title },
      ip,
    });
  });
}

const audiencesFor = (signedIn: boolean): BannerAudience[] => [
  "EVERYONE",
  signedIn ? "SIGNED_IN" : "SIGNED_OUT",
];

/** Active banners for the home page, for a signed-in or signed-out visitor. */
export async function getHomeBanners(signedIn: boolean): Promise<PublicBannerView[]> {
  const rows = await getDb().banner.findMany({
    where: { isActive: true, audience: { in: audiencesFor(signedIn) } },
    select: ROW_SELECT,
    orderBy: DISPLAY_ORDER,
    take: MAX_HOME_BANNERS,
  });
  return rows.map((row) => {
    const { id, title, description, ctaLabel, ctaUrl, desktopImageUrl, mobileImageUrl } = toView(row);
    return { id, title, description, ctaLabel, ctaUrl, desktopImageUrl, mobileImageUrl };
  });
}

/** Banners are decoration: a DB outage renders the home page without them, not an error page. */
export async function getHomeBannersOrEmpty(signedIn: boolean): Promise<PublicBannerView[]> {
  try {
    return await getHomeBanners(signedIn);
  } catch (err) {
    unstable_rethrow(err);
    console.error("[banners] home banners failed:", err instanceof Error ? err.message : err);
    return [];
  }
}

/**
 * Image bytes plus whether anyone may see them. Images of inactive banners are for staff
 * previews only; images not attached to any banner are not served.
 */
export async function getBannerImage(
  imageId: string,
): Promise<{ mimeType: string; data: Uint8Array; isPublic: boolean } | null> {
  const image = await getDb().bannerImage.findUnique({
    where: { id: imageId },
    select: {
      mimeType: true,
      data: true,
      desktopFor: { select: { isActive: true } },
      mobileFor: { select: { isActive: true } },
    },
  });
  const banner = image?.desktopFor ?? image?.mobileFor;
  if (!image || !banner) return null;
  return { mimeType: image.mimeType, data: image.data, isPublic: banner.isActive };
}
