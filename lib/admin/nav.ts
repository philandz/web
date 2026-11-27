import {
  Building2,
  LayoutDashboard,
  Megaphone,
  PieChart,
  ScrollText,
  Settings as SettingsIcon,
  Share2,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { routes } from "@/constants/routes";
import type { FeatureFlag } from "@/lib/features";

export type AdminNavKey =
  | "overview"
  | "users"
  | "orgs"
  | "budgets"
  | "portfolios"
  | "sharing"
  | "notifications"
  | "audit"
  | "settings";

export type AdminNavGroupKey = "overview" | "people" | "data" | "system";

export interface AdminNavItem {
  key: AdminNavKey;
  href: string;
  icon: LucideIcon;
  /** Feature flag that must be on for the item to show. */
  flag?: FeatureFlag;
}

export interface AdminNavGroup {
  key: AdminNavGroupKey;
  items: AdminNavItem[];
}

/** One place that says which admin screens exist, how they group and what the active one is. */
export const ADMIN_NAV: AdminNavGroup[] = [
  { key: "overview", items: [{ key: "overview", href: routes.admin, icon: LayoutDashboard }] },
  {
    key: "people",
    items: [
      { key: "users", href: routes.adminUsers, icon: Users },
      { key: "orgs", href: routes.adminOrgs, icon: Building2 },
    ],
  },
  {
    key: "data",
    items: [
      { key: "budgets", href: routes.adminBudgets, icon: Wallet },
      { key: "portfolios", href: routes.adminPortfolios, icon: PieChart },
      { key: "sharing", href: routes.adminSharing, icon: Share2 },
    ],
  },
  {
    key: "system",
    items: [
      { key: "notifications", href: routes.adminNotifications, icon: Megaphone, flag: "notifications" },
      { key: "audit", href: routes.adminAudit, icon: ScrollText },
      { key: "settings", href: routes.adminSettings, icon: SettingsIcon },
    ],
  },
];

function stripTrailingSlash(path: string): string {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

/** The nav item a pathname belongs to; detail pages belong to their list. Locale prefix is ignored. */
export function matchAdminNav(pathname: string): AdminNavKey | null {
  const path = stripTrailingSlash(pathname.replace(/^\/(vi|en)(?=\/|$)/, "") || "/");
  if (path === routes.admin || path === "/") return path === routes.admin ? "overview" : null;
  for (const group of ADMIN_NAV) {
    for (const item of group.items) {
      if (item.key === "overview") continue;
      if (path === item.href || path.startsWith(`${item.href}/`)) return item.key;
    }
  }
  return null;
}

/** Groups with flag-gated items removed; empty groups disappear. */
export function visibleAdminNav(isEnabled: (flag: FeatureFlag) => boolean): AdminNavGroup[] {
  return ADMIN_NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.flag || isEnabled(item.flag)),
  })).filter((group) => group.items.length > 0);
}
