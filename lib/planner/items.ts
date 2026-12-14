/** Inventory helpers (Life OS M7.4). Dates "YYYY-MM-DD". */

const DAY = 86_400_000;
const ms = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);

export type WarrantyState = { state: "none" } | { state: "active" | "soon" | "expired"; days: number };

/** Where a warranty stands today: "soon" within 30 days. */
export function warrantyState(until: string, today: string): WarrantyState {
  if (!until) return { state: "none" };
  const days = Math.round((ms(until) - ms(today)) / DAY);
  if (days < 0) return { state: "expired", days: -days };
  return { state: days <= 30 ? "soon" : "active", days };
}

/** Maintenance choices offered in the form (any RRULE the planner accepts also works). */
export const MAINTENANCE_RULES = [
  "",
  "FREQ=MONTHLY;INTERVAL=1",
  "FREQ=MONTHLY;INTERVAL=3",
  "FREQ=MONTHLY;INTERVAL=6",
  "FREQ=YEARLY;INTERVAL=1",
] as const;

/** Total value per currency (VND and USD are never added together). */
export function totals(items: { price: number; currency: string }[]): [string, number][] {
  const m = new Map<string, number>();
  for (const it of items) if (it.price > 0) m.set(it.currency, (m.get(it.currency) ?? 0) + it.price);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}
