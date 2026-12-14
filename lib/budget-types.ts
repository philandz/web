import type { LucideIcon } from "lucide-react";
import { BarChart2, CreditCard, LayoutGrid, PiggyBank, Share2 } from "lucide-react";
import type { BudgetType } from "@/services/budget-service";
import { isFeatureEnabled } from "@/lib/features";

/**
 * Single source of truth for per-budget-type visuals (plan T0.5). Class strings are
 * written out in full so Tailwind can see them.
 */
export interface BudgetTypeMeta {
  /** Legacy English name — kept for the detail screens that are not i18n-ready yet. */
  label: string;
  /** i18n key of the friendly type name, e.g. "budget.list.typeSaving". */
  labelKey: string;
  Icon: LucideIcon;
  emoji: string;
  /** icon tile: background + foreground */
  iconBg: string;
  /** pill/badge classes */
  badge: string;
  /** top stripe background */
  stripe: string;
  /** raw colours for inline styles */
  hex: { stripe: string; iconBg: string; iconFg: string };
}

export const BUDGET_TYPE_META: Record<BudgetType, BudgetTypeMeta> = {
  standard: {
    label: "Standard", labelKey: "budget.list.typeStandard", Icon: LayoutGrid, emoji: "⊞",
    iconBg: "bg-info/12 text-info",
    badge: "border-info/30 bg-info/10 text-info",
    stripe: "bg-info",
    hex: { stripe: "#38bdf8", iconBg: "#e0f2fe", iconFg: "#0369a1" },
  },
  saving: {
    label: "Saving", labelKey: "budget.list.typeSaving", Icon: PiggyBank, emoji: "🐷",
    iconBg: "bg-good/12 text-good",
    badge: "border-good/30 bg-good/10 text-good",
    stripe: "bg-good",
    hex: { stripe: "#22c984", iconBg: "#dcfce7", iconFg: "#15803d" },
  },
  debt: {
    label: "Debt", labelKey: "budget.list.typeDebt", Icon: CreditCard, emoji: "💳",
    iconBg: "bg-bad/12 text-bad",
    badge: "border-bad/30 bg-bad/10 text-bad",
    stripe: "bg-bad",
    hex: { stripe: "#f05c6e", iconBg: "#fee2e2", iconFg: "#b91c1c" },
  },
  invest: {
    label: "Invest", labelKey: "budget.list.typeInvest", Icon: BarChart2, emoji: "📈",
    iconBg: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
    badge: "border-violet-200 bg-violet-500/10 text-violet-600 dark:border-violet-800 dark:text-violet-400",
    stripe: "bg-violet-500",
    hex: { stripe: "#9d74f5", iconBg: "#ede9fe", iconFg: "#6d28d9" },
  },
  sharing: {
    label: "Sharing", labelKey: "budget.list.typeSharing", Icon: Share2, emoji: "🤝",
    iconBg: "bg-warn/12 text-warn",
    badge: "border-warn/30 bg-warn/10 text-warn",
    stripe: "bg-warn",
    hex: { stripe: "#f59e0b", iconBg: "#fef3c7", iconFg: "#b45309" },
  },
};

export function budgetTypeMeta(type: BudgetType | string | undefined): BudgetTypeMeta {
  return BUDGET_TYPE_META[type as BudgetType] ?? BUDGET_TYPE_META.standard;
}

/**
 * Whether income/expense entries can be added by hand to a budget of this type.
 * Sharing budgets keep their own expenses (split + settle) and are not part of the
 * personal ledger; a Saving budget becomes a fund once the savingFund flag is on and
 * then only changes through fund transfers and investments. A Debt budget becomes a debt
 * book once the debtV2 flag is on and then only changes through recorded debt payments.
 */
export function acceptsManualEntries(
  type: BudgetType | string | undefined,
  savingFundOn: boolean = isFeatureEnabled("savingFund"),
  debtV2On: boolean = isFeatureEnabled("debtV2"),
): boolean {
  if (type === "sharing") return false;
  if (type === "saving") return !savingFundOn;
  if (type === "debt") return !debtV2On;
  return true;
}
