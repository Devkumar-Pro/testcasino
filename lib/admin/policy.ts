import { isStaff, type AppRole, type StaffRole } from "@/lib/auth/roles";

/**
 * Who may change whom. Pure functions so the rules are unit-tested in isolation;
 * the service enforces them inside a serializable transaction.
 */
export type Actor = { id: string; role: AppRole };
export type Target = { id: string; role: AppRole; disabled: boolean };
export type UserChange = { role?: StaffRole; disabled?: boolean };

export type PolicyResult =
  | { ok: true }
  | { ok: false; status: 400 | 403 | 409; code: "FORBIDDEN" | "CONFLICT" | "BAD_REQUEST"; message: string };

const deny = (message: string): PolicyResult => ({ ok: false, status: 403, code: "FORBIDDEN", message });

export function canCreateStaff(actor: Actor): boolean {
  return actor.role === "SUPER_ADMIN";
}

/**
 * @param activeSuperAdmins number of SUPER_ADMIN accounts that are not disabled
 *        (including the target if it is one). Read inside the same transaction.
 */
export function checkUserChange(
  actor: Actor,
  target: Target,
  change: UserChange,
  activeSuperAdmins: number,
): PolicyResult {
  const changesRole = change.role !== undefined && change.role !== target.role;
  const changesDisabled = change.disabled !== undefined && change.disabled !== target.disabled;

  if (!changesRole && !changesDisabled) {
    return { ok: false, status: 400, code: "BAD_REQUEST", message: "Nothing to change" };
  }
  if (!isStaff(actor.role)) return deny("Staff only");
  if (actor.id === target.id) {
    return deny("You can't change your own role or status");
  }

  if (target.role === "PLAYER") {
    // Staff and player accounts are separate: players are never promoted.
    if (changesRole) return deny("Player accounts can't be given staff roles");
    return { ok: true }; // ADMIN and SUPER_ADMIN may disable/enable players.
  }

  // Target is staff: only a SUPER_ADMIN manages staff.
  if (actor.role !== "SUPER_ADMIN") return deny("Only a super admin can manage staff");

  const removesSuperAdmin =
    target.role === "SUPER_ADMIN" &&
    !target.disabled &&
    ((changesRole && change.role !== "SUPER_ADMIN") || (changesDisabled && change.disabled === true));

  if (removesSuperAdmin && activeSuperAdmins <= 1) {
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: "The last active super admin can't be demoted or disabled",
    };
  }
  return { ok: true };
}
