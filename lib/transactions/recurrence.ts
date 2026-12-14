/**
 * Helpers for recurring transactions (plan 2026-12-01 M0.4). Rules are the
 * subset the entry service understands: FREQ=DAILY|WEEKLY|MONTHLY|YEARLY with
 * an optional INTERVAL. Dates are "YYYY-MM-DD" strings.
 */

export type RecurrenceFreq = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

export interface ParsedRule {
  freq: RecurrenceFreq;
  interval: number;
}

const FREQS: RecurrenceFreq[] = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"];

export function parseRule(rule: string | null | undefined): ParsedRule | null {
  if (!rule) return null;
  let freq: RecurrenceFreq | null = null;
  let interval = 1;
  for (const part of rule.split(";")) {
    const [k, v] = part.split("=").map((s) => s.trim());
    if (k === "FREQ") freq = FREQS.includes(v as RecurrenceFreq) ? (v as RecurrenceFreq) : null;
    if (k === "INTERVAL") {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1) return null;
      interval = n;
    }
  }
  return freq ? { freq, interval } : null;
}

/** Average number of occurrences per month (30.44 days / 52.18 weeks / 12 months a year). */
export function occurrencesPerMonth(rule: ParsedRule): number {
  switch (rule.freq) {
    case "DAILY":
      return 30.44 / rule.interval;
    case "WEEKLY":
      return 52.18 / 12 / rule.interval;
    case "MONTHLY":
      return 1 / rule.interval;
    case "YEARLY":
      return 1 / 12 / rule.interval;
  }
}

/** Amount per month on average, rounded to whole units (VND has no minor unit). */
export function monthlyEquivalent(amount: number, rule: ParsedRule): number {
  return Math.round(amount * occurrencesPerMonth(rule));
}

/** Whole days from `today` to `date` (negative when overdue). */
export function daysUntil(date: string, today: string): number {
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const b = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/**
 * Parts for a localized rule label: e.g. { key: "monthly", interval: 1, day: 15 }
 * → "Hằng tháng · ngày 15". The anchor is the template's own date.
 */
export function ruleLabelParts(rule: ParsedRule, anchor: string) {
  const day = Number(anchor.slice(8, 10));
  const month = Number(anchor.slice(5, 7));
  const weekday = new Date(Date.UTC(+anchor.slice(0, 4), month - 1, day)).getUTCDay();
  return {
    key: rule.freq.toLowerCase() as "daily" | "weekly" | "monthly" | "yearly",
    interval: rule.interval,
    day,
    month,
    weekday,
  };
}
