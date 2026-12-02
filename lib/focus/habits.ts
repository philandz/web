/** Habit helpers (Life OS M6): goal text, progress and the year heatmap. Dates "YYYY-MM-DD". */

import type { Checkin, Habit } from "@/services/focus-service";

const DAY = 86_400_000;
const ms = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);
const ymdOf = (t: number) => new Date(t).toISOString().slice(0, 10);

export const HABIT_COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#14b8a6", "#3b82f6", "#8b5cf6", "#ec4899"];

/** Weekday of a date, 0 = Sunday (as stored in `rest_weekdays`). */
export function weekday(ymd: string): number {
  return new Date(ms(ymd)).getUTCDay();
}

export function isRestDay(h: Pick<Habit, "rest_weekdays">, ymd: string): boolean {
  return h.rest_weekdays.includes(weekday(ymd));
}

/** What a day's value adds to the goal: check habits count 1 per checked day. */
export function amount(h: Pick<Habit, "kind">, value: number): number {
  return h.kind === "check" ? (value > 0 ? 1 : 0) : Math.max(0, value);
}

/** 0..1 of the current period's goal. */
export function periodProgress(h: Habit): number {
  return h.target > 0 ? Math.min(1, h.period_value / h.target) : 0;
}

/** Was one day's goal met (daily habits), or did the day count (weekly ones)? */
export function dayMet(h: Pick<Habit, "kind" | "period" | "target">, value: number): boolean {
  if (h.period === "week") return amount(h, value) > 0;
  return amount(h, value) >= Math.max(1, h.kind === "check" ? 1 : h.target);
}

/** Heat level 0-4 of one day. */
export function level(h: Pick<Habit, "kind" | "period" | "target">, value: number): number {
  if (value <= 0) return 0;
  if (h.kind === "check") return 4;
  const goal = h.period === "week" ? Math.max(1, h.target / 7) : Math.max(1, h.target);
  const r = value / goal;
  return r >= 1 ? 4 : r >= 0.66 ? 3 : r >= 0.33 ? 2 : 1;
}

export interface HeatCell {
  date: string;
  value: number;
  level: number;
  /** Outside the window (padding of the first and last weeks) or in the future. */
  blank: boolean;
  rest: boolean;
}

/**
 * Weeks (columns, Monday first) covering `from..to`, GitHub style. `to` is usually today;
 * days after `to` and before `from` are blank padding.
 */
export function heatmap(
  h: Pick<Habit, "kind" | "period" | "target" | "rest_weekdays">,
  checkins: Checkin[],
  from: string,
  to: string,
): HeatCell[][] {
  const values = new Map(checkins.map((c) => [c.date, c.value]));
  const start = ms(from) - ((new Date(ms(from)).getUTCDay() + 6) % 7) * DAY;
  const end = ms(to);
  const weeks: HeatCell[][] = [];
  for (let w = start; w <= end; w += 7 * DAY) {
    const col: HeatCell[] = [];
    for (let i = 0; i < 7; i++) {
      const t = w + i * DAY;
      const date = ymdOf(t);
      const value = values.get(date) ?? 0;
      col.push({
        date,
        value,
        level: level(h, value),
        blank: t < ms(from) || t > end,
        rest: h.rest_weekdays.includes(new Date(t).getUTCDay()),
      });
    }
    weeks.push(col);
  }
  return weeks;
}

/** Share of active (non-rest) days met in a list of checkins over `from..to`. */
export function completionRate(
  h: Pick<Habit, "kind" | "period" | "target" | "rest_weekdays">,
  checkins: Checkin[],
  from: string,
  to: string,
): number {
  const values = new Map(checkins.map((c) => [c.date, c.value]));
  let active = 0;
  let met = 0;
  for (let t = ms(from); t <= ms(to); t += DAY) {
    const d = ymdOf(t);
    if (h.rest_weekdays.includes(new Date(t).getUTCDay())) continue;
    active++;
    if (dayMet(h, values.get(d) ?? 0)) met++;
  }
  return active ? met / active : 0;
}

/** The next value when the card's main button is pressed. */
export function stepValue(h: Habit, direction: 1 | -1): number {
  if (h.kind === "check") return h.today_value > 0 ? 0 : 1;
  const step = h.kind === "duration" ? 5 : 1;
  return Math.max(0, h.today_value + direction * step);
}
