import { canCreateStaff, checkUserChange, type Actor, type Target } from "@/lib/admin/policy";

const superAdmin: Actor = { id: "sa", role: "SUPER_ADMIN" };
const admin: Actor = { id: "ad", role: "ADMIN" };
const player: Actor = { id: "pl", role: "PLAYER" };

const t = (id: string, role: Target["role"], disabled = false): Target => ({ id, role, disabled });

describe("canCreateStaff", () => {
  it("only SUPER_ADMIN", () => {
    expect(canCreateStaff(superAdmin)).toBe(true);
    expect(canCreateStaff(admin)).toBe(false);
    expect(canCreateStaff(player)).toBe(false);
  });
});

describe("checkUserChange", () => {
  it("rejects a no-op change", () => {
    expect(checkUserChange(superAdmin, t("x", "ADMIN"), {}, 2)).toMatchObject({ ok: false, status: 400 });
    expect(checkUserChange(superAdmin, t("x", "ADMIN"), { role: "ADMIN" }, 2)).toMatchObject({ ok: false });
  });

  it("players can't change anyone", () => {
    expect(checkUserChange(player, t("x", "PLAYER"), { disabled: true }, 2)).toMatchObject({ ok: false, status: 403 });
  });

  it("nobody can change themselves (no self-demotion, no self-disable)", () => {
    expect(checkUserChange(superAdmin, t("sa", "SUPER_ADMIN"), { role: "ADMIN" }, 5)).toMatchObject({ ok: false, status: 403 });
    expect(checkUserChange(admin, t("ad", "ADMIN"), { disabled: true }, 5)).toMatchObject({ ok: false, status: 403 });
  });

  describe("player targets", () => {
    it("ADMIN and SUPER_ADMIN can disable and enable players", () => {
      expect(checkUserChange(admin, t("p", "PLAYER"), { disabled: true }, 1).ok).toBe(true);
      expect(checkUserChange(superAdmin, t("p", "PLAYER", true), { disabled: false }, 1).ok).toBe(true);
    });

    it("players can never be promoted to staff, even by a super admin", () => {
      expect(checkUserChange(superAdmin, t("p", "PLAYER"), { role: "ADMIN" }, 1)).toMatchObject({ ok: false, status: 403 });
      expect(checkUserChange(superAdmin, t("p", "PLAYER"), { role: "SUPER_ADMIN" }, 1)).toMatchObject({ ok: false });
    });
  });

  describe("staff targets", () => {
    it("an ADMIN can't touch other staff", () => {
      expect(checkUserChange(admin, t("a2", "ADMIN"), { disabled: true }, 2)).toMatchObject({ ok: false, status: 403 });
      expect(checkUserChange(admin, t("s2", "SUPER_ADMIN"), { role: "ADMIN" }, 2)).toMatchObject({ ok: false, status: 403 });
    });

    it("a SUPER_ADMIN can promote, demote, disable and enable staff", () => {
      expect(checkUserChange(superAdmin, t("a", "ADMIN"), { role: "SUPER_ADMIN" }, 1).ok).toBe(true);
      expect(checkUserChange(superAdmin, t("s2", "SUPER_ADMIN"), { role: "ADMIN" }, 2).ok).toBe(true);
      expect(checkUserChange(superAdmin, t("a", "ADMIN"), { disabled: true }, 1).ok).toBe(true);
      expect(checkUserChange(superAdmin, t("a", "ADMIN", true), { disabled: false }, 1).ok).toBe(true);
    });
  });

  describe("last active super admin", () => {
    it("can't be demoted or disabled", () => {
      expect(checkUserChange(superAdmin, t("s2", "SUPER_ADMIN"), { role: "ADMIN" }, 1)).toMatchObject({ ok: false, status: 409 });
      expect(checkUserChange(superAdmin, t("s2", "SUPER_ADMIN"), { disabled: true }, 1)).toMatchObject({ ok: false, status: 409 });
    });

    it("a disabled super admin isn't counted as removing the last active one", () => {
      expect(checkUserChange(superAdmin, t("s2", "SUPER_ADMIN", true), { role: "ADMIN" }, 1).ok).toBe(true);
    });
  });
});
