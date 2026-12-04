/**
 * Role model, shared by server and client (no server-only imports).
 * Must match `enum Role` in prisma/schema.prisma.
 *
 * - PLAYER: self-registered; the only role that can play.
 * - ADMIN: staff; can manage players.
 * - SUPER_ADMIN: staff; can also create and manage staff.
 * Staff and player accounts are separate: a player can never be promoted to staff.
 */
export const ROLES = ["PLAYER", "ADMIN", "SUPER_ADMIN"] as const;
export type AppRole = (typeof ROLES)[number];

export const STAFF_ROLES = ["ADMIN", "SUPER_ADMIN"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const isRole = (value: unknown): value is AppRole =>
  typeof value === "string" && (ROLES as readonly string[]).includes(value);

export const isStaff = (role: AppRole): role is StaffRole =>
  (STAFF_ROLES as readonly string[]).includes(role);
