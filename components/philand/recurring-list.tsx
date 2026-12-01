"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatTile } from "@/components/ui/stat-tile";
import { EmptyState } from "@/components/state/empty-state";
import { formatCurrency, formatIsoDate, useFormatLocale } from "@/lib/format";
import { todayYmd } from "@/lib/date/calendar";
import { daysUntil, monthlyEquivalent, parseRule, ruleLabelParts } from "@/lib/transactions/recurrence";
import { useCancelRecurrenceMutation, useRecurringTransactionsQuery } from "@/modules/transaction/hooks";
import type { Transaction } from "@/services/transaction-service";

type BudgetRef = { id: string; name: string; currency: string };

/** Recurring transactions of the given budgets (plan 2026-12-01 M0.4). */
export function RecurringList({ budgets }: { budgets: BudgetRef[] }) {
  const t = useTranslations("budget.recurring");
  const locale = useFormatLocale();
  const budgetIds = useMemo(() => budgets.map((b) => b.id), [budgets]);
  const byId = useMemo(() => new Map(budgets.map((b) => [b.id, b])), [budgets]);
  const { data: items = [], isLoading, isError } = useRecurringTransactionsQuery(budgetIds);
  const cancel = useCancelRecurrenceMutation();
  const [pending, setPending] = useState<Transaction | null>(null);
  const today = todayYmd();

  // Totals only make sense per currency; VND is the common case.
  const totals = useMemo(() => {
    let expense = 0;
    let income = 0;
    for (const it of items) {
      const rule = parseRule(it.recurrenceRule);
      if (!rule || byId.get(it.budgetId)?.currency !== "VND") continue;
      const m = monthlyEquivalent(it.amount, rule);
      if (it.type === "income") income += m;
      else if (it.type === "expense") expense += m;
    }
    return { expense, income };
  }, [items, byId]);

  const ruleText = (it: Transaction) => {
    const rule = parseRule(it.recurrenceRule);
    if (!rule) return t("rule.unsupported");
    const p = ruleLabelParts(rule, it.date);
    return t(`rule.${p.key}`, { interval: p.interval, day: p.day, month: p.month, weekday: t(`weekday.${p.weekday}`) });
  };

  const whenText = (date?: string) => {
    if (!date) return t("noNext");
    const d = daysUntil(date, today);
    if (d < 0) return t("overdue", { days: -d });
    if (d === 0) return t("today");
    return t("inDays", { days: d });
  };

  if (budgets.length === 0) {
    return <EmptyState title={t("noBudgets")} />;
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={t("monthlyExpense")} value={formatCurrency(totals.expense, "VND", locale)} hint={t("monthlyHint")} />
        <StatTile label={t("monthlyIncome")} value={formatCurrency(totals.income, "VND", locale)} hint={t("monthlyHint")} />
        <StatTile label={t("count")} value={items.length} />
      </div>

      {isError ? (
        <EmptyState title={t("loadError")} />
      ) : isLoading ? (
        <div className="surface-panel rounded-2xl p-6 text-sm text-muted-foreground">{t("loading")}</div>
      ) : items.length === 0 ? (
        <EmptyState title={t("empty")} description={t("emptyHint")} />
      ) : (
        <ul className="surface-panel divide-y divide-border/60 rounded-2xl" aria-label={t("title")}>
          {items.map((it) => {
            const budget = byId.get(it.budgetId);
            const overdue = it.nextOccurrence ? daysUntil(it.nextOccurrence, today) < 0 : false;
            return (
              <li key={it.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{it.description || t("untitled")}</p>
                  <p className="text-xs text-muted-foreground">
                    {budget?.name ?? "—"} · {ruleText(it)}
                  </p>
                </div>
                <div className="w-40 text-right text-xs">
                  <p className="text-foreground">{it.nextOccurrence ? formatIsoDate(it.nextOccurrence, locale) : "—"}</p>
                  <p className={overdue ? "font-medium text-red-700" : "text-muted-foreground"}>{whenText(it.nextOccurrence)}</p>
                </div>
                <p className={`w-36 text-right text-sm font-semibold tabular-nums ${it.type === "income" ? "text-emerald-700" : "text-foreground"}`}>
                  {it.type === "income" ? "+" : "−"}
                  {formatCurrency(it.amount, budget?.currency ?? "VND", locale)}
                </p>
                <Button variant="ghost" size="sm" onClick={() => setPending(it)}>
                  {t("stop")}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title={t("stopTitle")}
        description={t("stopDescription", { name: pending?.description ?? "" })}
        confirmLabel={t("stop")}
        cancelLabel={t("cancel")}
        loadingLabel={t("stopping")}
        destructive
        loading={cancel.isPending}
        onConfirm={() => {
          if (!pending) return;
          cancel.mutate(pending.id, { onSettled: () => setPending(null) });
        }}
      />
    </div>
  );
}
