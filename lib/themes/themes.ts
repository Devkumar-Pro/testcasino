import "server-only";
import { unstable_rethrow } from "next/navigation";
import { getDb } from "@/lib/db";
import { Prisma } from "@/lib/generated/prisma/client";
import { AppError } from "@/lib/http/errors";
import { writeAudit } from "@/lib/admin/audit";
import type { Actor } from "@/lib/admin/policy";
import { DEFAULT_THEME_ID, MAX_CUSTOM_THEMES } from "@/lib/themes/constants";
import { themeStyleSheet } from "@/lib/themes/css";
import type { ThemeInput } from "@/lib/validation/theme";

/** What staff see about a theme. */
export type AdminThemeView = {
  id: string;
  name: string;
  background: string;
  foreground: string;
  accent: string;
  isBuiltIn: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const ROW_SELECT = {
  id: true,
  name: true,
  background: true,
  foreground: true,
  accent: true,
  isBuiltIn: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** Built-ins first, then custom themes oldest first. */
const DISPLAY_ORDER = [{ isBuiltIn: "desc" as const }, { createdAt: "asc" as const }];

const notFound = () => new AppError(404, "NOT_FOUND", "Theme not found");
const builtInLocked = () => new AppError(409, "CONFLICT", "Built-in themes can't be changed or deleted");
const nameTaken = () =>
  new AppError(409, "CONFLICT", "A theme with this name already exists", [
    { path: "name", message: "A theme with this name already exists" },
  ]);

const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";

export async function listThemesForAdmin(): Promise<AdminThemeView[]> {
  return getDb().theme.findMany({
    select: ROW_SELECT,
    orderBy: DISPLAY_ORDER,
    take: MAX_CUSTOM_THEMES + 10,
  });
}

/** New custom themes start inactive; activating is a separate, deliberate step. */
export async function createTheme(actor: Actor, input: ThemeInput, ip: string): Promise<AdminThemeView> {
  try {
    return await getDb().$transaction(async (tx) => {
      const custom = await tx.theme.count({ where: { isBuiltIn: false } });
      if (custom >= MAX_CUSTOM_THEMES) {
        throw new AppError(409, "CONFLICT", `You can have up to ${MAX_CUSTOM_THEMES} custom themes`);
      }
      const created = await tx.theme.create({
        data: { ...input, createdById: actor.id },
        select: ROW_SELECT,
      });
      await writeAudit(tx, {
        action: "THEME_CREATED",
        actorId: actor.id,
        metadata: { themeId: created.id, name: created.name },
        ip,
      });
      return created;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw nameTaken();
    throw err;
  }
}

export async function updateTheme(
  actor: Actor,
  id: string,
  input: ThemeInput,
  ip: string,
): Promise<AdminThemeView> {
  try {
    return await getDb().$transaction(async (tx) => {
      const current = await tx.theme.findUnique({ where: { id }, select: { isBuiltIn: true } });
      if (!current) throw notFound();
      if (current.isBuiltIn) throw builtInLocked();

      const updated = await tx.theme.update({ where: { id }, data: input, select: ROW_SELECT });
      await writeAudit(tx, {
        action: "THEME_UPDATED",
        actorId: actor.id,
        metadata: { themeId: id, name: updated.name },
        ip,
      });
      return updated;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw nameTaken();
    throw err;
  }
}

export async function deleteTheme(actor: Actor, id: string, ip: string): Promise<void> {
  await getDb().$transaction(async (tx) => {
    const current = await tx.theme.findUnique({
      where: { id },
      select: { name: true, isBuiltIn: true, isActive: true },
    });
    if (!current) throw notFound();
    if (current.isBuiltIn) throw builtInLocked();
    if (current.isActive) {
      throw new AppError(409, "CONFLICT", "Activate another theme before deleting this one");
    }

    await tx.theme.delete({ where: { id } });
    await writeAudit(tx, {
      action: "THEME_DELETED",
      actorId: actor.id,
      metadata: { themeId: id, name: current.name },
      ip,
    });
  });
}

const MAX_SERIALIZATION_RETRIES = 3;

/**
 * Makes `id` the theme players see. SERIALIZABLE so two staff activating different
 * themes at the same moment can't leave two (or zero) active.
 */
export async function activateTheme(actor: Actor, id: string, ip: string): Promise<AdminThemeView> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await getDb().$transaction(
        async (tx) => {
          const target = await tx.theme.findUnique({ where: { id }, select: ROW_SELECT });
          if (!target) throw notFound();

          const previous = await tx.theme.findMany({
            where: { isActive: true, id: { not: id } },
            select: { id: true },
          });
          if (target.isActive && previous.length === 0) return target;

          await tx.theme.updateMany({ where: { isActive: true, id: { not: id } }, data: { isActive: false } });
          const activated = await tx.theme.update({
            where: { id },
            data: { isActive: true },
            select: ROW_SELECT,
          });
          await writeAudit(tx, {
            action: "THEME_ACTIVATED",
            actorId: actor.id,
            metadata: { themeId: id, name: target.name, previousThemeIds: previous.map((t) => t.id) },
            ip,
          });
          return activated;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (err) {
      const conflict = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2034";
      if (conflict && attempt < MAX_SERIALIZATION_RETRIES) continue;
      if (conflict) throw new AppError(409, "CONFLICT", "Another change happened at the same time; try again");
      throw err;
    }
  }
}

/**
 * The stylesheet for the player-facing theme, or null for the default look.
 * Themes are decoration: a DB outage renders the default theme, not an error page.
 */
export async function getPlayerThemeCssOrNull(): Promise<string | null> {
  try {
    const theme = await getDb().theme.findFirst({
      where: { isActive: true },
      select: { id: true, background: true, foreground: true, accent: true },
      orderBy: { updatedAt: "desc" },
    });
    if (!theme || theme.id === DEFAULT_THEME_ID) return null;
    return themeStyleSheet(theme);
  } catch (err) {
    unstable_rethrow(err);
    console.error("[themes] active theme failed:", err instanceof Error ? err.message : err);
    return null;
  }
}
