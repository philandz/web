import { daysUntil } from "@/lib/transactions/recurrence";
import type { DebtAccount } from "@/services/debt-service";
import type { DateKind, Occurrence } from "@/services/planner-service";
import type { Transaction } from "@/services/transaction-service";

export interface UpcomingItem {
  id: string;
  kind: "recurring" | "debt" | "date";
  title: string;
  date: string;
  daysAway: number;
  /** Money items only (recurring, debt). */
  amount?: number;
  type?: Transaction["type"];
  budgetId?: string;
  /** Important dates only. */
  dateKind?: DateKind;
  dateId?: string;
  years?: number;
  /** Debt items carry their own currency; recurring items use their budget's. */
  currency?: string;
}

/**
 * Home "next 14 days" list: recurring transactions, debt instalments (M1) and important dates
 * (M2). Overdue items stay at the top.
 */
export function upcomingFromRecurring(items: Transaction[], today: string, horizonDays = 14): UpcomingItem[] {
  return items
    .filter((it) => it.nextOccurrence)
    .map((it) => ({
      id: it.id,
      kind: "recurring" as const,
      title: it.description,
      date: it.nextOccurrence!,
      daysAway: daysUntil(it.nextOccurrence!, today),
      amount: it.amount,
      type: it.type,
      budgetId: it.budgetId,
    }))
    .filter((it) => it.daysAway <= horizonDays)
    .sort((a, b) => a.daysAway - b.daysAway || a.title.localeCompare(b.title));
}

/** Greeting bucket by local hour. */
export function greetingKey(hour: number): "morning" | "afternoon" | "evening" {
  if (hour >= 4 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  return "evening";
}

/** Next instalment of each open debt account, within the horizon. */
export function upcomingFromDebts(accounts: DebtAccount[], today: string, horizonDays = 14): UpcomingItem[] {
  return accounts
    .filter((a) => a.status === "active" && a.nextDue?.dueDate)
    .map((a) => ({
      id: `debt-${a.id}`,
      kind: "debt" as const,
      title: a.name,
      date: a.nextDue!.dueDate,
      daysAway: daysUntil(a.nextDue!.dueDate, today),
      amount: a.nextDue!.totalMinor,
      type: "expense" as const,
      budgetId: a.budgetId,
      currency: a.currency || "VND",
    }))
    .filter((it) => it.daysAway <= horizonDays);
}

export function mergeUpcoming(...lists: UpcomingItem[][]): UpcomingItem[] {
  return lists.flat().sort((a, b) => a.daysAway - b.daysAway || a.title.localeCompare(b.title));
}

/** Important-date occurrences from the planner (already limited to the window by the API). */
export function upcomingFromDates(occurrences: Occurrence[]): UpcomingItem[] {
  return occurrences.map((o) => ({
    id: `date-${o.date_id}-${o.date}`,
    kind: "date" as const,
    title: o.title,
    date: o.date,
    daysAway: o.days_until,
    dateKind: o.kind,
    dateId: o.date_id,
    years: o.years,
  }));
}
