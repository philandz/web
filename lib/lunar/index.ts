/**
 * Vietnamese lunar calendar by table lookup (ADR-0004). The table is the one the planner
 * service seeds (planner/tools/lunar), so a date shows the same lunar day on the web and in
 * reminders. Covers 1900-01-31 … 2199-12.
 */
import { LUNAR_FIRST_START, LUNAR_FIRST_YEAR, LUNAR_MONTHS } from "./months-data";

export interface LunarDate {
  year: number;
  month: number;
  day: number;
  isLeap: boolean;
}

interface Month {
  year: number;
  month: number;
  isLeap: boolean;
  /** Days since 1970-01-01 (UTC) of day 1. */
  start: number;
  days: number;
}

const DAY_MS = 86_400_000;
const toDayNumber = (ymd: string) => Math.floor(Date.parse(`${ymd}T00:00:00Z`) / DAY_MS);
const toYmd = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

let cache: { months: Month[]; byKey: Map<string, Month> } | null = null;

function table() {
  if (cache) return cache;
  const months: Month[] = [];
  const byKey = new Map<string, Month>();
  let start = toDayNumber(LUNAR_FIRST_START);
  let year = LUNAR_FIRST_YEAR;
  for (let i = 0; i < LUNAR_MONTHS.length; i++) {
    const v = LUNAR_MONTHS.charCodeAt(i) - 48;
    const month = v >> 2;
    const isLeap = Boolean(v & 2);
    const days = 29 + (v & 1);
    if (i > 0 && month === 1 && !isLeap) year += 1;
    const m = { year, month, isLeap, start, days };
    months.push(m);
    byKey.set(`${year}-${month}-${isLeap ? 1 : 0}`, m);
    start += days;
  }
  cache = { months, byKey };
  return cache;
}

/** First and last solar day covered. */
export function lunarRange(): [string, string] {
  const { months } = table();
  const last = months[months.length - 1];
  return [toYmd(months[0].start), toYmd(last.start + last.days - 1)];
}

export function toLunar(ymd: string): LunarDate | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const n = toDayNumber(ymd);
  const { months } = table();
  let lo = 0;
  let hi = months.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const m = months[mid];
    if (n < m.start) hi = mid - 1;
    else if (n >= m.start + m.days) lo = mid + 1;
    else return { year: m.year, month: m.month, day: n - m.start + 1, isLeap: m.isLeap };
  }
  return null;
}

export function lunarMonthDays(year: number, month: number, isLeap = false): number | null {
  return table().byKey.get(`${year}-${month}-${isLeap ? 1 : 0}`)?.days ?? null;
}

/** Exact conversion; null if the (leap) month does not exist or the day is past its end. */
export function toSolar(l: LunarDate): string | null {
  const m = table().byKey.get(`${l.year}-${l.month}-${l.isLeap ? 1 : 0}`);
  if (!m || l.day < 1 || l.day > m.days) return null;
  return toYmd(m.start + l.day - 1);
}

/** Leap month of a lunar year, 0 if none. */
export function leapMonth(year: number): number {
  for (let m = 1; m <= 12; m++) if (table().byKey.has(`${year}-${m}-1`)) return m;
  return 0;
}

/** "10/6", "10/6 nhuận" (vi) / "10/6 leap" (en); with the year when asked. */
export function formatLunar(l: LunarDate, opts: { year?: boolean; leapLabel?: string } = {}): string {
  const base = `${l.day}/${l.month}${opts.year && l.year ? `/${l.year}` : ""}`;
  return l.isLeap ? `${base} ${opts.leapLabel ?? "N"}` : base;
}

/** Label under a calendar cell: "1/6" on the first day of a month, else the day. */
export function lunarCellLabel(ymd: string): string {
  const l = toLunar(ymd);
  if (!l) return "";
  return l.day === 1 ? `${l.day}/${l.month}${l.isLeap ? "N" : ""}` : String(l.day);
}
