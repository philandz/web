import type { DailyPoint } from "@/services/plan-service";

const DAY = 86_400_000;
const dayNo = (ymd: string) => Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10)) / DAY;

/** Days in a period, both ends included. */
export function periodLength(from: string, to: string): number {
  return Math.max(1, dayNo(to) - dayNo(from) + 1);
}

/**
 * Running total of spending through the period: one point per day from the first day to
 * `until` (inclusive), x = 0-based day index. Days with no entries carry the total forward.
 */
export function cumulativeSpend(daily: DailyPoint[], from: string, until: string): { x: number; total: number }[] {
  const byDay = new Map<number, number>();
  for (const p of daily) byDay.set(dayNo(p.date), (byDay.get(dayNo(p.date)) ?? 0) + p.expense);
  const start = dayNo(from);
  const end = dayNo(until);
  const out: { x: number; total: number }[] = [];
  let total = 0;
  for (let d = start; d <= end; d++) {
    total += byDay.get(d) ?? 0;
    out.push({ x: d - start, total });
  }
  return out;
}

/**
 * Spend against an even pace: positive = ahead of plan (spending faster), negative = behind.
 * `pacePct` is how far through the period today is (periodPacePct).
 */
export function paceGap(spent: number, available: number, pacePct: number): number {
  return spent - (available * pacePct) / 100;
}
