"use client";

import { ArrowLeftRight, CalendarHeart, Home, Menu, PieChart, Repeat } from "lucide-react";
import { useTranslations } from "next-intl";

import { routes } from "@/constants/routes";
import { usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useVisibleModules } from "@/modules/workspace/hooks";

/** Phone bottom bar (ADR-0005): the most used screens one tap away; "More" opens the full drawer. */
export function MobileTabBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const t = useTranslations("dashboard.shell");
  const router = useRouter();
  const pathname = usePathname();
  const planner = useVisibleModules().has("planner");

  const tabs = [
    { href: routes.root, icon: Home, label: t("home"), active: pathname === "/" || pathname === "" },
    { href: routes.finance, icon: PieChart, label: t("financeOverview"), active: pathname === routes.finance || pathname.startsWith(routes.budgets) },
    { href: routes.transactions, icon: ArrowLeftRight, label: t("transactions"), active: pathname === routes.transactions },
    planner
      ? { href: routes.dates, icon: CalendarHeart, label: t("dates"), active: pathname === routes.dates }
      : { href: routes.financeRecurring, icon: Repeat, label: t("recurring"), active: pathname === routes.financeRecurring },
  ];

  return (
    <nav
      aria-label={t("workspace")}
      className="surface-panel fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border/60 px-1 pb-[max(env(safe-area-inset-bottom),0.25rem)] pt-1 md:hidden"
    >
      {tabs.map((tab) => (
        <button
          key={tab.href}
          type="button"
          onClick={() => router.push(tab.href)}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium",
            tab.active ? "text-primary" : "text-muted-foreground",
          )}
        >
          <tab.icon className="h-5 w-5" />
          <span className="max-w-full truncate px-1">{tab.label}</span>
        </button>
      ))}
      <button
        type="button"
        onClick={onOpenMenu}
        className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium text-muted-foreground"
      >
        <Menu className="h-5 w-5" />
        <span>{t("more")}</span>
      </button>
    </nav>
  );
}
