"use client";

import { useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { CalendarHeart, CheckCheck, ChevronLeft, ChevronRight, ClipboardCheck, Timer, Wallet } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/state/empty-state";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { acceptsManualEntries } from "@/lib/budget-types";
import { addDays, formatDmy, todayYmd } from "@/lib/date/calendar";
import { formatCurrency, useFormatLocale } from "@/lib/format";
import { KIND_ICON } from "@/lib/planner/dates";
import { planKeys } from "@/lib/query-keys";
import { change, inPeriod, periodOf, previous, type PeriodKind } from "@/lib/review/period";
import { cn } from "@/lib/utils";
import { useBudgetsQuery } from "@/modules/budget/hooks";
import { useOccurrencesQuery, useTasksQuery } from "@/modules/planner/hooks";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";
import { useVisibleModules } from "@/modules/workspace/hooks";
import { planService } from "@/services/plan-service";
import { transactionService } from "@/services/transaction-service";

/** Weekly / monthly review of the selected org (Life OS M5.1). Read-only, built from existing APIs. */
export default function ReviewPage() {
  const t = useTranslations("dashboard.review");
  const tShell = useTranslations("dashboard.shell");
  const tDates = useTranslations("planner.dates");
  const locale = useLocale();
  const fmtLocale = useFormatLocale();
  const router = useRouter();
  const tenant = useTenantContext();
  const orgId = tenant.selectedOrgId ?? "";
  const visible = useVisibleModules();
  const planner = visible.has("planner");
  const today = todayYmd();

  const [kind, setKind] = useState<PeriodKind>("week");
  const [offset, setOffset] = useState(0);
  const period = periodOf(kind, today, offset);
  const before = previous(period);

  const { data: paged } = useBudgetsQuery({ orgId, page: 1, pageSize: 50 });
  const ledgers = useMemo(() => (paged?.items ?? []).filter((b) => acceptsManualEntries(b.type)), [paged]);
  // Totals per currency: summing VND with USD would mean nothing.
  const byCurrency = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const b of ledgers) m.set(b.currency, [...(m.get(b.currency) ?? []), b.id]);
    return [...m.entries()];
  }, [ledgers]);

  const summaries = useQueries({
    queries: byCurrency.flatMap(([currency, ids]) =>
      [period, before].map((p) => ({
        queryKey: ["review", "summary", currency, ids.join(","), p.from, p.to],
        queryFn: () =>
          transactionService
            .listTransactions({ budgetIds: ids, dateFrom: p.from, dateTo: p.to, pageSize: 1, includeSummary: true })
            .then((r) => r.summary ?? { count: 0, income: 0, expense: 0, transferIn: 0, transferOut: 0 }),
      })),
    ),
  });

  const ledgerIds = ledgers.map((b) => b.id);
  const { data: topExpenses } = useQuery({
    queryKey: ["review", "top", ledgerIds.join(","), period.from, period.to],
    queryFn: () =>
      transactionService.listTransactions({
        budgetIds: ledgerIds,
        type: "expense",
        dateFrom: period.from,
        dateTo: period.to,
        sortBy: "amount",
        sortDir: "desc",
        pageSize: 5,
      }),
    enabled: ledgerIds.length > 0,
  });

  // Plan vs actual: each budget's own period (current or previous), month view only.
  const planOffset = kind === "month" && offset >= -1 ? offset : null;
  const plans = useQueries({
    queries: ledgers.slice(0, 8).map((b) => ({
      queryKey: planKeys.summary(b.id, planOffset ?? 0),
      queryFn: () => planService.getPeriodSummary(b.id, planOffset ?? 0),
      enabled: planOffset !== null,
      staleTime: 60_000,
    })),
  });

  const { data: done = [] } = useTasksQuery(orgId || null, { view: "done" }, planner);
  const { data: overdue = [] } = useTasksQuery(orgId || null, { view: "today" }, planner);
  const doneInPeriod = done.filter((task) => inPeriod(task.completed_at, period));
  const overdueCount = overdue.filter((task) => task.due_date < today).length;
  const { data: upcoming = [] } = useOccurrencesQuery(orgId || null, today, addDays(today, 30), planner);

  if (!orgId) return <EmptyState title={tShell("noOrganization")} description={t("subtitle")} />;

  const money = (n: number, currency: string) => formatCurrency(n, currency, fmtLocale);
  const pct = (n: number | null) => (n === null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(0)}%`);
  const periodLabel =
    kind === "month"
      ? new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { month: "long", year: "numeric" }).format(
          new Date(`${period.from}T00:00:00`),
        )
      : `${formatDmy(period.from)} – ${formatDmy(period.to)}`;

  return (
    <div className="space-y-5 animate-fade-in-up">
      <PageHeader title={t("title")} description={t("subtitle")} icon={<ClipboardCheck className="h-5 w-5" />} />

      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl
          value={kind}
          onChange={(v) => {
            setKind(v as PeriodKind);
            setOffset(0);
          }}
          options={[
            { value: "week", label: t("week") },
            { value: "month", label: t("month") },
          ]}
        />
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={t("previous")} onClick={() => setOffset((o) => o - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[10rem] text-center text-sm font-semibold capitalize text-foreground">{periodLabel}</span>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={t("next")} disabled={offset >= 0} onClick={() => setOffset((o) => Math.min(0, o + 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <section className="surface-panel space-y-4 rounded-2xl p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <Wallet className="h-4 w-4" />
          {t("money")}
        </h2>
        {byCurrency.length === 0 ? <p className="text-sm text-muted-foreground">{t("noBudgets")}</p> : null}
        {byCurrency.map(([currency], i) => {
          const now = summaries[i * 2]?.data;
          const prev = summaries[i * 2 + 1]?.data;
          if (!now) return <p key={currency} className="text-sm text-muted-foreground">{t("loading")}</p>;
          const net = now.income - now.expense;
          return (
            <div key={currency} className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-xl bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">{t("expense")}</p>
                <p className="text-lg font-semibold text-foreground">{money(now.expense, currency)}</p>
                <p className={cn("text-xs", (change(now.expense, prev?.expense ?? 0) ?? 0) > 0 ? "text-destructive" : "text-emerald-600")}>
                  {t("vsPrevious", { pct: pct(change(now.expense, prev?.expense ?? 0)) })}
                </p>
              </div>
              <div className="rounded-xl bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">{t("income")}</p>
                <p className="text-lg font-semibold text-foreground">{money(now.income, currency)}</p>
                <p className="text-xs text-muted-foreground">{t("vsPrevious", { pct: pct(change(now.income, prev?.income ?? 0)) })}</p>
              </div>
              <div className="rounded-xl bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">{t("net")}</p>
                <p className={cn("text-lg font-semibold", net < 0 ? "text-destructive" : "text-emerald-600")}>{money(net, currency)}</p>
                <p className="text-xs text-muted-foreground">{t("entries", { count: now.count })}</p>
              </div>
            </div>
          );
        })}

        {topExpenses?.items.length ? (
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-foreground">{t("topExpenses")}</p>
            {topExpenses.items.map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => router.push(routes.budgetDetail(tx.budgetId))}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted"
              >
                <span className="min-w-0 truncate">
                  {tx.description || "—"} <span className="text-xs text-muted-foreground">· {formatDmy(tx.date)}</span>
                </span>
                <span className="font-semibold tabular-nums">
                  {money(tx.amount, ledgers.find((b) => b.id === tx.budgetId)?.currency ?? "VND")}
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {planOffset !== null && plans.some((q) => q.data) ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">{t("planVsActual")}</p>
            {ledgers.slice(0, 8).map((b, i) => {
              const s = plans[i]?.data;
              if (!s || !s.totalAvailable) return null;
              const used = Math.min(100, (s.totalSpent / s.totalAvailable) * 100);
              return (
                <div key={b.id} className="space-y-1">
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="truncate text-foreground">
                      {b.name} <span className="text-muted-foreground">({formatDmy(s.periodFrom)} – {formatDmy(s.periodTo)})</span>
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {money(s.totalSpent, b.currency)} / {money(s.totalAvailable, b.currency)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn("h-full rounded-full", s.totalSpent > s.totalAvailable ? "bg-destructive" : "bg-primary")}
                      style={{ width: `${used}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </section>

      {planner ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="surface-panel space-y-3 rounded-2xl p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <CheckCheck className="h-4 w-4" />
              {t("tasksDone", { count: doneInPeriod.length })}
            </h2>
            {overdueCount ? <p className="text-sm text-destructive">{t("overdue", { count: overdueCount })}</p> : null}
            {doneInPeriod.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noTasksDone")}</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {doneInPeriod.slice(0, 10).map((task) => (
                  <li key={task.id} className="truncate text-foreground">
                    ✓ {task.title}
                  </li>
                ))}
              </ul>
            )}
            {done.length >= 100 ? <p className="text-xs text-muted-foreground">{t("doneCap")}</p> : null}
          </section>

          <section className="surface-panel space-y-3 rounded-2xl p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <CalendarHeart className="h-4 w-4" />
              {t("upcomingDates")}
            </h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noUpcoming")}</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {upcoming.slice(0, 8).map((o) => {
                  const Icon = KIND_ICON[o.kind] ?? KIND_ICON.other;
                  return (
                    <li key={`${o.date_id}-${o.date}`} className="flex items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0" style={{ color: "hsl(var(--module-planner))" }} />
                      <span className="min-w-0 flex-1 truncate">{o.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {o.days_until === 0 ? tDates("today") : tDates("inDays", { days: o.days_until })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      <section className="surface-panel flex items-center gap-3 rounded-2xl p-5 text-sm text-muted-foreground">
        <Timer className="h-4 w-4 shrink-0" />
        {t("focusSoon")}
      </section>
    </div>
  );
}
