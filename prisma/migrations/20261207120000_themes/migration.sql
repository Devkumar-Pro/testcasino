-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'THEME_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'THEME_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'THEME_DELETED';
ALTER TYPE "AuditAction" ADD VALUE 'THEME_ACTIVATED';

-- CreateTable
CREATE TABLE "Theme" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "isBuiltIn" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "background" TEXT NOT NULL,
    "foreground" TEXT NOT NULL,
    "accent" TEXT NOT NULL,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Theme_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Theme_name_key" ON "Theme"("name");

-- CreateIndex
CREATE INDEX "Theme_isActive_idx" ON "Theme"("isActive");

-- AddForeignKey
ALTER TABLE "Theme" ADD CONSTRAINT "Theme_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Built-in themes (ids match lib/themes/constants.ts). Dark is the original look and starts active.
INSERT INTO "Theme" ("id", "name", "isBuiltIn", "isActive", "background", "foreground", "accent", "updatedAt") VALUES
    ('00000000-0000-4000-8000-000000000001', 'Dark', true, true, '#09090b', '#fafafa', '#059669', CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000002', 'Light', true, false, '#ffffff', '#09090b', '#047857', CURRENT_TIMESTAMP);
