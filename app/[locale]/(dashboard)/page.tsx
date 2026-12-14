"use client";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, CalendarClock, Landmark, Plus, Repeat, Wallet } from "lucide-react";

import { DaySheet } from "@/components/home/day-sheet";
import { FocusToday } from "@/components/home/focus-today";
import { TodayTasks } from "@/components/home/today-tasks";
import { OrgOverview } from "@/components/philand/org-overview";
import { EmptyState } from "@/components/state/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { useAuthStore } from "@/lib/auth-store";
import { acceptsManualEntries } from "@/lib/budget-types";
import { isFeatureEnabled } from "@/lib/features";
import { todayYmd } from "@/lib/date/calendar";
import { formatCurrency, useFormatLocale } from "@/lib/format";
import { greetingKey, mergeUpcoming, upcomingFromDates, upcomingFromDebts, upcomingFromRecurring } from "@/lib/home/upcoming";
import { formatLunar, toLunar } from "@/lib/lunar";
import { KIND_ICON } from "@/lib/planner/dates";
import { addDays } from "@/lib/date/calendar";
import { useOccurrencesQuery } from "@/modules/planner/hooks";
import { debtKeys } from "@/lib/query-keys";
import { debtService } from "@/services/debt-service";
import { MODULE_META } from "@/lib/modules";
import { cn } from "@/lib/utils";
import { useBudgetsQuery } from "@/modules/budget/hooks";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";
import { useRecurringTransactionsQuery } from "@/modules/transaction/hooks";
import { MODULE_ORDER, SHIPPED_MODULES, useVisibleModules } from "@/modules/workspace/hooks";

/** Home of the selected org (ADR-0005, master plan M1): today, the next 14 days and a finance snapshot. */
export default function HomePage() {
  const t = useTranslations("dashboard.home");
  const tShell = useTranslations("dashboard.shell");
  const tModules = useTranslations("dashboard.settings.modules");
  const locale = useFormatLocale();
  const router = useRouter();
  const tenant = useTenantContext();
  const profile = useAuthStore((s) => s.profile);
  const orgId = tenant.selectedOrgId ?? "";
  const visible = useVisibleModules();

  const { data: paged, isLoading } = useBudgetsQuery({ orgId, page: 1, pageSize: 50 });
  const budgets = useMemo(() => paged?.items ?? [], [paged]);
  const ledgers = useMemo(() => budgets.filter((b) => acceptsManualEntries(b.type)), [budgets]);
  const ledgerIds = useMemo(() => ledgers.map((b) => b.id), [ledgers]);
  const currencyOf = useMemo(() => new Map(budgets.map((b) => [b.id, b.currency])), [budgets]);
  const { data: recurring = [], isLoading: loadingRecurring } = useRecurringTransactionsQuery(ledgerIds);

  // Debt books are few per org; one accounts request each.
  const debtBudgetIds = useMemo(() => budgets.filter((b) => b.type === "debt").map((b) => b.id), [budgets]);
  const debtQueries = useQueries({
    queries: debtBudgetIds.map((id) => ({
      queryKey: debtKeys.accounts(id),
      queryFn: () => debtService.listAccounts(id, true),
    })),
  });
  const debtAccounts = debtQueries.flatMap((q) => q.data ?? []);

  const today = todayYmd();
  const { data: occurrences = [] } = useOccurrencesQuery(orgId || null, today, addDays(today, 14), visible.has("planner"));
  const upcoming = mergeUpcoming(
    upcomingFromRecurring(recurring, today),
    upcomingFromDebts(debtAccounts, today),
    upcomingFromDates(occurrences),
  );
  const now = new Date();
  const dateText = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(now);

  if (!orgId) {
    return <EmptyState title={tShell("noOrganization")} description={t("subtitle")} />;
  }

  const refreshed = isFeatureEnabled("uiRefresh");
  // ", 27/10 âm" after the due text: households plan by both calendars.
  const lunarSuffix = (ymd: string) => {
    const l = toLunar(ymd);
    return l ? `, ${t("lunarShort", { date: formatLunar(l, { leapLabel: t("day.leap") }) })}` : "";
  };
  const comingSoon = MODULE_ORDER.filter((m) => visible.has(m) && !SHIPPED_MODULES.includes(m));

  const whenText = (days: number) => {
    if (days < 0) return t("overdue", { days: -days });
    if (days === 0) return t("today");
    if (days === 1) return t("tomorrow");
    return t("inDays", { days });
  };

  const greeting = (
    <header className={cn("surface-panel rounded-2xl p-5 md:p-6", refreshed && "ui-card flex flex-col justify-center")}>
      {/* With the day sheet beside it the date line would repeat the sheet. */}
      {refreshed ? null : <p className="text-sm capitalize text-muted-foreground">{dateText}</p>}
      <h1 className="mt-1 text-2xl font-semibold text-foreground md:text-3xl">
        {t(`greeting.${greetingKey(now.getHours())}`, { name: profile?.displayName ?? "" })}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("orgLine", { org: tenant.selectedOrganization?.name ?? "" })}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => router.push(ledgers.length === 1 ? routes.budgetDetail(ledgers[0].id) : routes.finance)}>
          <Plus className="mr-1 h-4 w-4" />
          {t("quickAddTransaction")}
        </Button>
        <Button size="sm" variant="outline" onClick={() => router.push(routes.finance)}>
          <Wallet className="mr-1 h-4 w-4" />
          {t("openFinance")}
        </Button>
      </div>
    </header>
  );

  return (
    <div className="animate-fade-in-up space-y-5">
      {refreshed ? (
        // ADR-0006: the day sheet beside the greeting, as on the canvas home.
        <div className="grid gap-5 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
          <DaySheet compact className="md:hidden" />
          <DaySheet className="hidden md:flex" />
          {greeting}
        </div>
      ) : (
        greeting
      )}

      {visible.has("planner") ? <TodayTasks orgId={orgId} /> : null}
      {visible.has("focus") ? <FocusToday orgId={orgId} /> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section className="surface-panel rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <CalendarClock className="h-4 w-4" />
              {t("upcomingTitle")}
            </h2>
            <Button size="sm" variant="ghost" onClick={() => router.push(routes.financeRecurring)}>
              {t("seeAll")}
              <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
          {loadingRecurring && ledgerIds.length > 0 ? (
            <p className="text-sm text-muted-foreground">{t("loading")}</p>
          ) : upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("upcomingEmpty")}</p>
          ) : (
            <ul className="space-y-2">
              {upcoming.slice(0, 8).map((it) => (
                <li key={it.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left hover:bg-muted/50"
                    onClick={() =>
                      router.push(
                        it.kind === "date"
                          ? `${routes.dates}?focus=${it.dateId}`
                          : it.kind === "debt"
                            ? routes.budgetDetail(it.budgetId!)
                            : routes.financeRecurring,
                      )
                    }
                  >
                  <span
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      background: `hsl(var(${it.kind === "date" ? "--module-planner" : "--module-finance"}) / 0.15)`,
                      color: `hsl(var(${it.kind === "date" ? "--module-planner" : "--module-finance"}))`,
                    }}
                  >
                    {it.kind === "date" ? (
                      (() => {
                        const Icon = KIND_ICON[it.dateKind ?? "other"];
                        return <Icon className="h-4 w-4" />;
                      })()
                    ) : it.kind === "debt" ? (
                      <Landmark className="h-4 w-4" />
                    ) : (
                      <Repeat className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{it.title || t("untitled")}</p>
                    <p className={it.daysAway < 0 ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                      {whenText(it.daysAway)}
                      {refreshed ? <span className="text-muted-foreground">{lunarSuffix(addDays(today, it.daysAway))}</span> : null}
                    </p>
                  </div>
                  {it.amount !== undefined ? (
                    <span className={it.type === "income" ? "text-sm font-semibold text-good" : "text-sm font-semibold text-foreground"}>
                      {it.type === "income" ? "+" : "−"}
                      {formatCurrency(it.amount, it.currency ?? currencyOf.get(it.budgetId ?? "") ?? "VND", locale)}
                    </span>
                  ) : it.years ? (
                    <span className="text-xs text-muted-foreground">{t("years", { years: it.years })}</span>
                  ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3">
          {isLoading ? (
            <div className="surface-panel rounded-2xl p-6">
              <p className="text-sm text-muted-foreground">{t("loading")}</p>
            </div>
          ) : budgets.length > 0 ? (
            <OrgOverview budgets={budgets} />
          ) : (
            <EmptyState
              scene="welcome"
              title={t("financeEmptyTitle")}
              description={t("financeEmptyBody")}
              action={<Button onClick={() => router.push(`${routes.budgets}?create=1`)}>{t("financeEmptyAction")}</Button>}
            />
          )}
        </section>
      </div>

      {comingSoon.length > 0 ? (
        <section className="surface-panel rounded-2xl p-5">
          <h2 className="mb-3 text-base font-semibold text-foreground">{t("comingSoonTitle")}</h2>
          <div className="flex flex-wrap gap-2">
            {comingSoon.map((m) => {
              const Icon = MODULE_META[m].icon;
              return (
                <Badge key={m} variant="secondary" className="gap-1.5 py-1">
                  <Icon className="h-3.5 w-3.5" style={{ color: `hsl(var(${MODULE_META[m].colorVar}))` }} />
                  {tModules(`names.${m}`)}
                </Badge>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
