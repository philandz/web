"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { formatCurrency, useFormatLocale } from "@/lib/format";
import { compound, loanSchedule, monthlyForGoal } from "@/lib/tools/finance";

import type { ToolProps } from "./dev-tools";
import { Field, parseAmount, Stat } from "./ui";

function useMoney() {
  const locale = useFormatLocale();
  return (n: number, currency = "VND") => (Number.isFinite(n) ? formatCurrency(Math.round(n), currency, locale) : "—");
}

export function LoanTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const money = useMoney();
  const [principal, setPrincipal] = useState("1.000.000.000");
  const [rate, setRate] = useState("9");
  const [months, setMonths] = useState("240");
  const [method, setMethod] = useState<"annuity" | "equal_principal">("equal_principal");
  const s = useMemo(
    () => loanSchedule(parseAmount(principal), parseAmount(rate), Number(months), method),
    [principal, rate, months, method],
  );
  const first = s.rows[0];
  const last = s.rows[s.rows.length - 1];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id="loan-principal" label={t("principal")} inputMode="decimal" value={principal} onChange={(e) => setPrincipal(e.target.value)} />
        <Field id="loan-rate" label={t("rate")} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
        <Field id="loan-months" label={t("months")} type="number" min={1} max={600} value={months} onChange={(e) => setMonths(e.target.value)} />
      </div>
      <SegmentedControl
        value={method}
        onChange={(v) => setMethod(v as typeof method)}
        options={[
          { value: "equal_principal", label: t("equalPrincipal") },
          { value: "annuity", label: t("annuity") },
        ]}
      />
      {first ? (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <Stat label={t("firstPayment")} value={money(first.payment)} />
            <Stat label={t("lastPayment")} value={money(last.payment)} />
            <Stat label={t("totalInterest")} value={money(s.totalInterest)} />
            <Stat label={t("totalPayment")} value={money(s.totalPayment)} />
          </div>
          <div className="max-h-80 overflow-auto rounded-xl border border-border">
            <table className="w-full text-right text-xs tabular-nums">
              <thead className="sticky top-0 bg-muted text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5 text-left">{t("month")}</th>
                  <th className="px-2 py-1.5">{t("payment")}</th>
                  <th className="px-2 py-1.5">{t("principalCol")}</th>
                  <th className="px-2 py-1.5">{t("interest")}</th>
                  <th className="px-2 py-1.5">{t("balance")}</th>
                </tr>
              </thead>
              <tbody>
                {s.rows.map((r) => (
                  <tr key={r.n} className="border-t border-border">
                    <td className="px-2 py-1 text-left">{r.n}</td>
                    <td className="px-2 py-1">{money(r.payment)}</td>
                    <td className="px-2 py-1">{money(r.principal)}</td>
                    <td className="px-2 py-1">{money(r.interest)}</td>
                    <td className="px-2 py-1">{money(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function CompoundTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const money = useMoney();
  const [initial, setInitial] = useState("50.000.000");
  const [monthly, setMonthly] = useState("5.000.000");
  const [rate, setRate] = useState("6");
  const [years, setYears] = useState("10");
  const r = useMemo(
    () => compound(parseAmount(initial) || 0, parseAmount(monthly) || 0, parseAmount(rate) || 0, Math.min(100, Number(years) || 0)),
    [initial, monthly, rate, years],
  );
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="c-initial" label={t("initial")} inputMode="decimal" value={initial} onChange={(e) => setInitial(e.target.value)} />
        <Field id="c-monthly" label={t("monthly")} inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} />
        <Field id="c-rate" label={t("rate")} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
        <Field id="c-years" label={t("years")} type="number" min={1} max={100} value={years} onChange={(e) => setYears(e.target.value)} />
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Stat label={t("final")} value={money(r.final)} />
        <Stat label={t("contributed")} value={money(r.contributed)} />
        <Stat label={t("earned")} value={money(r.interest)} />
      </div>
      {r.byYear.length ? (
        <div className="space-y-1">
          {r.byYear.map((y) => (
            <div key={y.year} className="flex items-center gap-2 text-xs">
              <span className="w-10 text-muted-foreground">
                {t("year")} {y.year}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${(y.balance / r.final) * 100}%` }} />
              </div>
              <span className="w-32 text-right tabular-nums">{money(y.balance)}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function SavingsTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const money = useMoney();
  const [target, setTarget] = useState("300.000.000");
  const [current, setCurrent] = useState("20.000.000");
  const [rate, setRate] = useState("5");
  const [months, setMonths] = useState("36");
  const need = monthlyForGoal(parseAmount(target) || 0, parseAmount(current) || 0, parseAmount(rate) || 0, Number(months) || 1);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="s-target" label={t("target")} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
        <Field id="s-current" label={t("current")} inputMode="decimal" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <Field id="s-rate" label={t("rate")} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
        <Field id="s-months" label={t("months")} type="number" min={1} max={600} value={months} onChange={(e) => setMonths(e.target.value)} />
      </div>
      {need > 0 ? <Stat label={t("needMonthly")} value={money(need)} /> : <p className="text-sm text-emerald-600">{t("reached")}</p>}
    </div>
  );
}

const FX_CURRENCIES = ["USD", "EUR", "JPY", "KRW", "CNY", "SGD", "THB", "AUD", "GBP"];

export function FxTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const money = useMoney();
  const [currency, setCurrency] = useState("USD");
  const [rate, setRate] = useState("25.400");
  const [amount, setAmount] = useState("100");
  const [dir, setDir] = useState<"to" | "from">("to");
  const r = parseAmount(rate);
  const a = parseAmount(amount);
  const result = dir === "to" ? a * r : a / r;
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">{t("fxHint")}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor="fx-cur" className="text-sm font-medium">
            {currency}
          </label>
          <select
            id="fx-cur"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
          >
            {FX_CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <Field id="fx-rate" label={t("fxRate")} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
        <Field id="fx-amount" label={t("amount")} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <SegmentedControl
        value={dir}
        onChange={(v) => setDir(v as "to" | "from")}
        options={[
          { value: "to", label: `${currency} → VND` },
          { value: "from", label: `VND → ${currency}` },
        ]}
      />
      <Stat
        label={t("result")}
        value={
          Number.isFinite(result)
            ? dir === "to"
              ? money(result)
              : new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(result)
            : "—"
        }
      />
    </div>
  );
}
