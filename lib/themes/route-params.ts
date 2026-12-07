import "server-only";
import { z } from "zod";
import { AppError } from "@/lib/http/errors";

/** A theme id from the URL; anything that isn't a UUID is simply not found. */
export function themeId(raw: string): string {
  const id = z.uuid().safeParse(raw);
  if (!id.success) throw new AppError(404, "NOT_FOUND", "Theme not found");
  return id.data;
}
