"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { Skeleton } from "@/components/ui/skeleton";
import { cumulativeSpend, paceGap, periodLength } from "@/lib/budget/ledger";
import { periodPacePct } from "@/lib/budget/progress";
import { addDays, todayYmd } from "@/lib/date/calendar";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePeriodSummaryQuery } from "@/modules/plan/hooks";
import type { CategoryProgress, PeriodSummary } from "@/services/plan-service";

import { PeriodSwitcher } from "./period-switcher";

interface PeriodLedgerProps {
  budgetId: string;
  currency: string;
  /** opens the plan tab or page */
  onEditPlan?: () => void;
}

/**
 * The period ledger of the refreshed finance screens (ADR-0006, canvas "Tài chính"): what is left
 * to spend and per day, spend against an even pace, and the plan by category with the pace mark.
 * Same data as PeriodOverview (insight's period summary); only the layout differs.
 */
export function PeriodLedger({ budgetId, currency, onEditPlan }: PeriodLedgerProps) {
  const t = useTranslations("budget.period");
  const locale = useLocale();
  const [offset, setOffset] = useState(0);
  const { data: s, isLoading, isError } = usePeriodSummaryQuery(budgetId, offset);
  const money = (v: number) => formatCurrency(v, currency, locale);

  if (isError) return <p className="text-sm text-muted-foreground">{t("loadError")}</p>;

  return (
    <div className="space-y-5" data-testid="period-ledger">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PeriodSwitcher offset={offset} onChange={setOffset} from={s?.periodFrom} to={s?.periodTo} />
        {s && offset === 0 ? <p className="text-sm text-muted-foreground">{t("daysLeft", { count: s.daysLeft })}</p> : null}
      </div>
      {isLoading || !s ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <>
          <Standing s={s} current={offset === 0} money={money} />
          <PlanTable s={s} current={offset === 0} money={money} onEditPlan={onEditPlan} />
        </>
      )}
    </div>
  );
}

/** insight's periods run [from, to): the last day is the day before `to`. */
function lastDay(s: PeriodSummary): string {
  return s.periodTo ? addDays(s.periodTo, -1) : s.periodFrom;
}

function pacePctOf(s: PeriodSummary, current: boolean): number {
  return current ? periodPacePct(s.periodFrom, lastDay(s), todayYmd()) : 100;
}

function Standing({ s, current, money }: { s: PeriodSummary; current: boolean; money: (v: number) => string }) {
  const t = useTranslations("budget.period.ledger");
  const tp = useTranslations("budget.period");
  const planned = s.totalAvailable > 0;
  const pace = pacePctOf(s, current);
  const gap = paceGap(s.totalSpent, s.totalAvailable, pace);
  return (
    <section aria-labelledby="ledger-left" className="surface-panel ui-card grid gap-6 rounded-2xl p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h2 id="ledger-left" className="text-sm font-medium text-muted-foreground">
            {t("leftTitle")}
          </h2>
          <p className={cn("font-num mt-1 text-4xl font-bold tracking-tight", planned && s.remaining < 0 ? "text-bad" : "text-foreground")}>
            {planned ? money(s.remaining) : tp("noPlan")}
          </p>
          {planned && current && s.daysLeft > 0 ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {t.rich("perDay", {
                amount: money(s.safeDailySpend),
                days: s.daysLeft,
                b: (c) => <strong className="font-num font-semibold text-foreground">{c}</strong>,
              })}
            </p>
          ) : null}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 text-sm">
          <Stat label={tp("income")} value={`+${money(s.income)}`} tone="good" />
          <Stat label={tp("spent")} value={`−${money(s.totalSpent)}`} />
          <Stat label={t("plan")} value={planned ? money(s.totalAvailable) : "—"} />
          {s.transferOut > 0 ? <Stat label={t("transferOut")} value={money(s.transferOut)} /> : null}
          {s.transferIn > 0 ? <Stat label={t("transferIn")} value={money(s.transferIn)} /> : null}
        </dl>
        {s.transferIn > 0 || s.transferOut > 0 ? <p className="text-xs text-muted-foreground">{t("transfersNote")}</p> : null}
      </div>
      <figure className="flex flex-col gap-2">
        <figcaption className="text-sm font-medium text-foreground">{t("chartTitle")}</figcaption>
        <SpendChart s={s} pace={pace} current={current} />
        {planned && current ? (
          <p className="text-sm text-muted-foreground">
            {gap > 0 ? t("ahead", { amount: money(gap) }) : t("behind", { amount: money(-gap) })}{" "}
            {s.daysLeft > 0 && s.remaining > 0 ? t("keep", { amount: money(s.safeDailySpend) }) : null}
          </p>
        ) : null}
      </figure>
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "good" }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("font-num truncate font-semibold", tone === "good" ? "text-good" : "text-foreground")}>{value}</dd>
    </div>
  );
}

/** Running spend (line) against the even plan (dashed diagonal), with today's pace mark. */
function SpendChart({ s, pace, current }: { s: PeriodSummary; pace: number; current: boolean }) {
  const t = useTranslations("budget.period.ledger");
  const W = 600;
  const H = 160;
  const last = lastDay(s);
  const len = periodLength(s.periodFrom, last);
  const until = current ? todayYmd() : last;
  const pts = cumulativeSpend(s.daily, s.periodFrom, until < s.periodFrom ? s.periodFrom : until > last ? last : until);
  const top = Math.max(s.totalAvailable, pts.at(-1)?.total ?? 0, 1) * 1.08;
  const x = (i: number) => (len <= 1 ? 0 : (i / (len - 1)) * W);
  const y = (v: number) => H - (v / top) * H;
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.x).toFixed(1)} ${y(p.total).toFixed(1)}`).join(" ");
  const usedPct = s.totalAvailable > 0 ? Math.round((s.totalSpent / s.totalAvailable) * 100) : 0;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="h-40 w-full overflow-visible"
      role="img"
      aria-label={t("chartLabel", { used: usedPct, pace: Math.round(pace) })}
    >
      <line x1="0" y1={H} x2={W} y2={H} stroke="hsl(var(--border))" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      {s.totalAvailable > 0 ? (
        <line
          x1="0"
          y1={H}
          x2={W}
          y2={y(s.totalAvailable)}
          stroke="hsl(var(--muted-foreground))"
          strokeWidth="1.25"
          strokeDasharray="5 5"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      {current ? (
        <line
          data-testid="ledger-pace"
          x1={x(Math.round(((len - 1) * pace) / 100))}
          x2={x(Math.round(((len - 1) * pace) / 100))}
          y1="0"
          y2={H}
          stroke="hsl(var(--mark))"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      <path d={line} fill="none" stroke="hsl(var(--primary))" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function PlanTable({
  s,
  current,
  money,
  onEditPlan,
}: {
  s: PeriodSummary;
  current: boolean;
  money: (v: number) => string;
  onEditPlan?: () => void;
}) {
  const t = useTranslations("budget.period.ledger");
  const tp = useTranslations("budget.period");
  const pace = pacePctOf(s, current);
  const len = periodLength(s.periodFrom, lastDay(s));
  const day = Math.min(len, Math.max(1, Math.round((pace / 100) * len)));
  const name = (c: CategoryProgress) => (c.categoryId === "" ? tp("unallocated") : c.name);
  // Categories with neither a plan nor spending this period are noise in a plan table.
  const shown = s.categories.filter((c) => c.available !== 0 || c.spent !== 0);
  const idle = s.categories.length - shown.length;
  return (
    <section aria-labelledby="ledger-plan" className="surface-panel ui-card rounded-2xl p-5 md:p-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="ledger-plan" className="text-base font-semibold text-foreground">
          {tp("byCategory")}
        </h2>
        <div className="flex items-baseline gap-4">
          {current ? <span className="text-xs text-muted-foreground">{t("tableHint", { day, total: len })}</span> : null}
          {onEditPlan ? (
            <button type="button" onClick={onEditPlan} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
              {tp("editPlan")}
            </button>
          ) : null}
        </div>
      </div>
      {s.categories.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{tp("noCategories")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm" data-testid="ledger-plan">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-medium">{t("colCategory")}</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">{t("colPlanned")}</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">{t("colSpent")}</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">{t("colLeft")}</th>
                <th scope="col" className="w-[30%] py-2 font-medium">{t("colUsed")}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => {
                const used = c.available > 0 ? (c.spent / c.available) * 100 : c.spent > 0 ? 100 : 0;
                // Flag clear outliers only: 15 points past the pace, not every category a day ahead.
                const fast = current && c.spent > 0 && used - pace >= FAST_MARGIN;
                return (
                  <tr key={c.categoryId || "unallocated"} className="border-b border-border/70" data-status={c.status}>
                    <th scope="row" className="py-2.5 pr-3 text-left font-medium text-foreground">
                      {name(c)}
                      {c.carryIn > 0 ? <span className="block text-xs font-normal text-muted-foreground">{tp("carryIn")}: +{money(c.carryIn)}</span> : null}
                    </th>
                    <td className="font-num py-2.5 pr-3 text-right">{money(c.available)}</td>
                    <td className={cn("font-num py-2.5 pr-3 text-right", c.status === "over" && "text-bad")}>{money(c.spent)}</td>
                    <td className="font-num py-2.5 pr-3 text-right">{money(c.available - c.spent)}</td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-num w-10 shrink-0 text-right text-xs text-muted-foreground">{Math.round(used)}%</span>
                        <MiniBar used={used} pace={current ? pace : undefined} status={c.status} />
                      </div>
                      {fast ? <span className="mt-1 block text-xs font-medium text-warn">{t("faster")}</span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="text-foreground">
                <th scope="row" className="pt-3 pr-3 text-left font-semibold">{t("total")}</th>
                <td className="font-num pt-3 pr-3 text-right font-semibold">{money(s.totalAvailable)}</td>
                <td className="font-num pt-3 pr-3 text-right font-semibold">{money(s.totalSpent)}</td>
                <td className="font-num pt-3 pr-3 text-right font-semibold">{money(s.remaining)}</td>
                <td className="font-num pt-3 text-xs text-muted-foreground">
                  {s.totalAvailable > 0 ? `${Math.round((s.totalSpent / s.totalAvailable) * 100)}%` : "—"}
                </td>
              </tr>
            </tfoot>
          </table>
          {idle > 0 ? <p className="mt-2 text-xs text-muted-foreground">{t("idle", { count: idle })}</p> : null}
        </div>
      )}
    </section>
  );
}

const FAST_MARGIN = 15;

const BAR: Record<CategoryProgress["status"], string> = { ok: "bg-good", warn: "bg-warn", over: "bg-bad" };

function MiniBar({ used, pace, status }: { used: number; pace?: number; status: CategoryProgress["status"] }) {
  return (
    <span className="relative block h-2 flex-1 rounded-full bg-muted" aria-hidden="true">
      <span className={cn("absolute inset-y-0 left-0 rounded-full", BAR[status])} style={{ width: `${Math.min(100, used)}%` }} />
      {pace !== undefined ? (
        <span className="absolute -bottom-1 -top-1 w-0.5 rounded-full bg-mark" style={{ left: `calc(${Math.min(100, pace)}% - 1px)` }} />
      ) : null}
    </span>
  );
}
