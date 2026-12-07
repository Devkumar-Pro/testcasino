import type { ComponentType } from "react";
import type { PublicUser } from "@/services/auth.service";
import { isStaff } from "@/lib/auth/roles";
import { ROUTES } from "@/lib/auth/routes";
import { AccountIcon, BannerIcon, HomeIcon, LobbyIcon, ThemeIcon, UsersIcon } from "@/components/layout/icons";

export type NavItem = { href: string; label: string; icon: ComponentType };

/**
 * Sidebar navigation per auth state. Add links here.
 * Links only reflect who is signed in: hiding one is not access control
 * (pages and APIs check the session and role themselves).
 */

/** Pre-login (signed out). */
export const PUBLIC_NAV: readonly NavItem[] = [{ href: ROUTES.home, label: "Home", icon: HomeIcon }];

/** Post-login: players. */
export const PLAYER_NAV: readonly NavItem[] = [
  { href: ROUTES.home, label: "Home", icon: HomeIcon },
  { href: ROUTES.lobby, label: "Lobby", icon: LobbyIcon },
  { href: ROUTES.account, label: "Account", icon: AccountIcon },
];

/** Post-login: staff (ADMIN, SUPER_ADMIN). */
export const STAFF_NAV: readonly NavItem[] = [
  { href: ROUTES.adminUsers, label: "Users", icon: UsersIcon },
  { href: ROUTES.adminBanners, label: "Banners", icon: BannerIcon },
  { href: ROUTES.adminThemes, label: "Themes", icon: ThemeIcon },
  { href: ROUTES.account, label: "Account", icon: AccountIcon },
];

export function navFor(user: PublicUser | null): readonly NavItem[] {
  if (!user) return PUBLIC_NAV;
  // No navigation until a temporary password has been changed.
  if (user.mustChangePassword) return [];
  return isStaff(user.role) ? STAFF_NAV : PLAYER_NAV;
}

/** "/" matches only itself; other links also match their sub-pages. */
export const isActivePath = (pathname: string, href: string) =>
  href === ROUTES.home ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
