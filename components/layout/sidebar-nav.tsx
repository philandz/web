"use client";

import { useTranslations } from "next-intl";
import { isFeatureEnabled } from "@/lib/features";
import { useRef, useEffect, useState } from "react";
import Image from "next/image";
import {
  BarChart3,
  ChevronDown,
  Home,
  LayoutDashboard,
  PieChart,
  Wallet,
  ArrowLeftRight,
  Bell,
  CalendarDays,
  CalendarHeart,
  ClipboardCheck,
  ListTodo,
  Wrench,
  Repeat,
  NotebookPen,
  Package,
  Repeat2,
  Timer,
} from "lucide-react";
import { PaletteTrigger } from "@/components/layout/user-command-palette";
import { MODULE_META } from "@/lib/modules";
import { MODULE_ORDER, SHIPPED_MODULES, useVisibleModules } from "@/modules/workspace/hooks";
import { useUnreadCountQuery } from "@/modules/notification/hooks";

import { UserMenuContent } from "@/components/layout/user-menu-content";
import { UserAvatar } from "@/components/ui/user-avatar";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routes } from "@/constants/routes";
import { matchAdminNav, visibleAdminNav } from "@/lib/admin/nav";
import type { AppOrgRole, AppUserType } from "@/lib/identity-normalize";
import type { IdentityOrganization } from "@/types/identity";
import { cn } from "@/lib/utils";

interface SidebarNavProps {
  userType: AppUserType;
  profileName: string;
  profileAvatar?: string;
  organizations: IdentityOrganization[];
  selectedOrgId: string | null;
  orgRole: AppOrgRole;
  onSelectOrganization: (orgId: string) => void;
  onNavigateDashboard: () => void;
  onNavigateOrganizations: () => void;
  /** Called after an admin item or a plain link item is chosen (phones close the drawer). */
  onNavigateAdmin?: () => void;
  onNavigateBudgets?: () => void;
  onNavigateTransactions?: () => void;
  onSignOut: () => void;
}

function NavItem({
  icon: Icon,
  label,
  active,
  onClick,
  soon,
  badge,
}: {
  icon: React.ElementType;
  label: string;
  active?: boolean;
  onClick?: () => void;
  soon?: boolean;
  /** Unread count shown as a pill; 0 or undefined hides it. */
  badge?: number;
}) {
  const soonLabel = useTranslations("dashboard.shell")("soon");
  return (
    <button
      onClick={onClick}
      data-active={active ? "true" : undefined}
      className={cn(
        "ui-nav-item group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150",
        active
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      <Icon
        className={cn(
          "h-4 w-4 shrink-0 transition-colors",
          active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
        )}
      />
      <span className="flex-1 text-left">{label}</span>
      {soon ? (
        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {soonLabel}
        </span>
      ) : null}
      {badge ? (
        <span
          className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-destructive px-1.5 text-[11px] font-semibold leading-5 text-white"
          data-testid="nav-badge"
        >
          {badge > 99 ? "99+" : badge}
        </span>
      ) : active ? (
        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
      ) : null}
    </button>
  );
}

function NavGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="pt-3">
      <p className="ui-nav-label px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/80">{label}</p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

export function SidebarNav({
  userType,
  profileName,
  profileAvatar,
  organizations,
  selectedOrgId,
  orgRole,
  onSelectOrganization,
  onNavigateDashboard,
  onNavigateOrganizations,
  onNavigateAdmin,
  onNavigateBudgets,
  onNavigateTransactions,
  onSignOut,
}: SidebarNavProps) {
  const tShell = useTranslations("dashboard.shell");
  const tAdminNav = useTranslations("admin.nav");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();

  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const isRoot = pathname === "/" || pathname === "" || pathname === "/admin";
  const isFinance = pathname === routes.finance;
  const tModules = useTranslations("dashboard.settings.modules");
  const visibleModules = useVisibleModules();
  const upcomingModules = MODULE_ORDER.filter((m) => visibleModules.has(m) && !SHIPPED_MODULES.includes(m));
  const go = (href: string) => {
    router.push(href);
    onNavigateAdmin?.();
  };
  const isOrgs = pathname === "/organization" || pathname.startsWith("/organization/") || pathname.includes("select-organization");
  const activeAdmin = matchAdminNav(pathname);
  const isBudgets = pathname === "/budgets" || pathname.startsWith("/budgets/");
  const isTransactions = pathname === "/transactions";
  const isRecurring = pathname === routes.financeRecurring;
  const isNotifications = pathname === "/notifications";
  const notificationsOn = userType !== "super_admin" && isFeatureEnabled("notifications");
  const unread = useUnreadCountQuery(notificationsOn);

  const selectedOrg = organizations.find((o) => o.id === selectedOrgId) ?? organizations[0] ?? null;

  return (
    <aside className="ui-sidebar surface-panel flex h-full flex-col rounded-2xl p-3 shadow-soft">

      {/* Brand header */}
      <div className="mb-5 flex items-center gap-2.5 px-2 pt-1">
        <Image src="/philand.png" alt="Philand" width={28} height={28} priority />
        <span className="text-sm font-semibold tracking-tight text-foreground">{tCommon("app.name")}</span>
      </div>

      {/* Primary nav */}
      {/* The list scrolls inside the panel so the profile menu (sign out, switch workspace) stays
          reachable on short screens with every module on. */}
      <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-1" aria-label={tCommon("app.name")}>
        {userType === "super_admin" ? (
          visibleAdminNav(isFeatureEnabled).map((group) => (
            <div key={group.key} className={cn(group.key !== "overview" && "pt-3")}>
              {group.key !== "overview" ? (
                <p className="ui-nav-label px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/80">
                  {tAdminNav(`groups.${group.key}`)}
                </p>
              ) : null}
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavItem
                    key={item.key}
                    icon={item.icon}
                    label={tAdminNav(`items.${item.key}`)}
                    active={activeAdmin === item.key}
                    onClick={() => {
                      router.push(item.href);
                      onNavigateAdmin?.();
                    }}
                  />
                ))}
              </div>
            </div>
          ))
        ) : (
          <>
            {/* Org switcher (ADR-0005): everything below belongs to the selected org. */}
            {organizations.length > 1 ? (
              <label className="mb-2 block px-1">
                <span className="sr-only">{tShell("workspace")}</span>
                <select
                  value={selectedOrgId ?? ""}
                  onChange={(e) => onSelectOrganization(e.target.value)}
                  className="h-9 w-full truncate rounded-xl border border-border bg-card px-2.5 text-sm font-medium text-foreground"
                >
                  {organizations.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <PaletteTrigger />
            <NavItem icon={Home} label={tShell("home")} active={isRoot} onClick={onNavigateDashboard} />
            {notificationsOn ? (
              <NavItem
                icon={Bell}
                label={tShell("notifications")}
                active={isNotifications}
                badge={unread.data?.total}
                onClick={() => go(routes.notifications)}
              />
            ) : null}

            <NavGroup label={tModules("names.finance")}>
              <NavItem icon={PieChart} label={tShell("financeOverview")} active={isFinance} onClick={() => go(routes.finance)} />
              <NavItem
                icon={Wallet}
                label={tShell("budgets")}
                active={isBudgets}
                onClick={() => onNavigateBudgets ? onNavigateBudgets() : router.push(routes.budgets)}
              />
              <NavItem
                icon={ArrowLeftRight}
                label={tShell("transactions")}
                active={isTransactions}
                onClick={() => onNavigateTransactions ? onNavigateTransactions() : router.push(routes.transactions)}
              />
              <NavItem icon={Repeat} label={tShell("recurring")} active={isRecurring} onClick={() => go(routes.financeRecurring)} />
            </NavGroup>

            {visibleModules.has("planner") ? (
              <NavGroup label={tModules("names.planner")}>
                <NavItem
                  icon={CalendarDays}
                  label={tShell("calendar")}
                  active={pathname === routes.calendar}
                  onClick={() => go(routes.calendar)}
                />
                <NavItem
                  icon={ListTodo}
                  label={tShell("tasks")}
                  active={pathname === routes.tasks}
                  onClick={() => go(routes.tasks)}
                />
                <NavItem
                  icon={CalendarHeart}
                  label={tShell("dates")}
                  active={pathname === routes.dates}
                  onClick={() => go(routes.dates)}
                />
                <NavItem
                  icon={Package}
                  label={tShell("inventory")}
                  active={pathname === routes.inventory}
                  onClick={() => go(routes.inventory)}
                />
              </NavGroup>
            ) : null}

            {visibleModules.has("focus") ? (
              <NavGroup label={tModules("names.focus")}>
                <NavItem
                  icon={Timer}
                  label={tShell("pomodoro")}
                  active={pathname === routes.pomodoro}
                  onClick={() => go(routes.pomodoro)}
                />
                <NavItem
                  icon={Repeat2}
                  label={tShell("habits")}
                  active={pathname === routes.habits}
                  onClick={() => go(routes.habits)}
                />
              </NavGroup>
            ) : null}

            {visibleModules.has("notes") ? (
              <NavGroup label={tModules("names.notes")}>
                <NavItem
                  icon={NotebookPen}
                  label={tShell("notes")}
                  active={pathname === routes.notes}
                  onClick={() => go(routes.notes)}
                />
              </NavGroup>
            ) : null}

            {visibleModules.has("review") || visibleModules.has("tools") ? (
              <NavGroup label={tShell("more")}>
                {visibleModules.has("review") ? (
                  <NavItem
                    icon={ClipboardCheck}
                    label={tShell("review")}
                    active={pathname === routes.review}
                    onClick={() => go(routes.review)}
                  />
                ) : null}
                {visibleModules.has("tools") ? (
                  <NavItem
                    icon={Wrench}
                    label={tShell("tools")}
                    active={pathname.startsWith(routes.tools)}
                    onClick={() => go(routes.tools)}
                  />
                ) : null}
              </NavGroup>
            ) : null}

            {upcomingModules.length > 0 ? (
              <NavGroup label={tShell("modulesGroup")}>
                {upcomingModules.map((m) => (
                  <NavItem
                    key={m}
                    icon={MODULE_META[m].icon}
                    label={tModules(`names.${m}`)}
                    soon
                    onClick={() => go(routes.settingsModules)}
                  />
                ))}
              </NavGroup>
            ) : null}

            <NavGroup label={tShell("workspace")}>
              <NavItem
                icon={BarChart3}
                label={tShell("organizationCenter")}
                active={isOrgs}
                onClick={onNavigateOrganizations}
              />
              <NavItem
                icon={LayoutDashboard}
                label={tModules("title")}
                active={pathname === routes.settingsModules}
                onClick={() => go(routes.settingsModules)}
              />
            </NavGroup>
          </>
        )}
      </nav>

      {/* User menu — bottom */}
      <div ref={profileRef} className="relative mt-auto shrink-0 px-1 pt-4">
        <div className="border-t border-border/50 pt-4">
          <button
            onClick={() => setProfileOpen((p) => !p)}
            data-testid="profile-menu"
            aria-haspopup="menu"
            aria-expanded={profileOpen}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-muted"
          >
            <UserAvatar name={profileName} src={profileAvatar} size={32} fallbackClassName="text-[11px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-foreground">{profileName}</span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {selectedOrg?.name ?? tShell("noOrganization")}
              </span>
            </span>
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200",
                profileOpen && "rotate-180"
              )}
            />
          </button>
        </div>

        {/* Profile dropdown — opens upward */}
        {profileOpen ? (
          <div className="absolute bottom-full left-0 right-0 mb-1.5 rounded-xl border border-border/80 bg-card p-1.5 shadow-float">
            <UserMenuContent
              userType={userType}
              organizations={organizations}
              selectedOrgId={selectedOrgId}
              onSelectOrganization={(id) => { onSelectOrganization(id); setProfileOpen(false); }}
              onSignOut={onSignOut}
            />
          </div>
        ) : null}
      </div>
    </aside>
  );
}
