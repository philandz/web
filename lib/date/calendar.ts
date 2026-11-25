/**
 * Calendar-date helpers for the app's date components. Dates are plain
 * "YYYY-MM-DD" strings (what the API stores), handled in local time with no
 * timezone shifts. Philand always shows dates as day/month/year.
 */

export type Ymd = string;

const pad = (n: number) => String(n).padStart(2, "0");

export function toYmd(d: Date): Ymd {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parses "YYYY-MM-DD" into a local date at midnight; null when it is not a real date. */
export function fromYmd(ymd: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd ?? "");
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return toYmd(d) === ymd ? d : null;
}

export function isValidYmd(ymd: string | null | undefined): ymd is Ymd {
  return fromYmd(ymd) !== null;
}

export function todayYmd(now = new Date()): Ymd {
  return toYmd(now);
}

export function addDays(ymd: Ymd, days: number): Ymd {
  const d = fromYmd(ymd)!;
  d.setDate(d.getDate() + days);
  return toYmd(d);
}

/** Same day `months` later, clamped to the month's last day (31 Jan + 1 → 28/29 Feb). */
export function addMonths(ymd: Ymd, months: number): Ymd {
  const d = fromYmd(ymd)!;
  const day = d.getDate();
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, last));
  return toYmd(target);
}

export function compareYmd(a: Ymd, b: Ymd): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Inside [min, max]; either bound may be missing. */
export function inBounds(ymd: Ymd, min?: Ymd | null, max?: Ymd | null): boolean {
  if (min && compareYmd(ymd, min) < 0) return false;
  if (max && compareYmd(ymd, max) > 0) return false;
  return true;
}

/** "20/11/2026": the display form everywhere, whatever the language. */
export function formatDmy(ymd: Ymd | null | undefined): string {
  const d = fromYmd(ymd);
  if (!d) return "";
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** "Thứ Sáu, 20 tháng 11, 2026" style label for screen readers and tooltips. */
export function formatLong(ymd: Ymd, locale: string): string {
  const d = fromYmd(ymd);
  if (!d) return "";
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

export function monthTitle(year: number, month: number, locale: string): string {
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", { month: "long", year: "numeric" }).format(
    new Date(year, month, 1)
  );
}

/** Short weekday names starting on Monday. */
export function weekdayLabels(locale: string): string[] {
  const fmt = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", { weekday: "short" });
  // 5 Jan 2026 is a Monday.
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2026, 0, 5 + i)));
}

export interface DayCell {
  ymd: Ymd;
  day: number;
  inMonth: boolean;
}

/** Six full weeks (Monday first) covering `month` (0-based) of `year`. */
export function monthGrid(year: number, month: number): DayCell[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const start = new Date(year, month, 1 - offset);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { ymd: toYmd(d), day: d.getDate(), inMonth: d.getMonth() === month };
  });
}

const TODAY_WORDS = new Set(["today", "hom nay", "hn", "nay"]);
const YESTERDAY_WORDS = new Set(["yesterday", "hom qua", "hq", "qua"]);
const TOMORROW_WORDS = new Set(["tomorrow", "ngay mai", "mai"]);

function stripAccents(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
}

/**
 * What a person typed into a date box, as YYYY-MM-DD, or null when it is not a date.
 * Day comes first: "20/11/2026", "20-11-26", "20.11", "20/11" (this year),
 * "20112026", "2026-11-20", and the words today / yesterday / tomorrow (also in Vietnamese).
 */
export function parseTypedDate(input: string, now = new Date()): Ymd | null {
  const text = stripAccents(input.trim().toLowerCase()).replace(/\s+/g, " ");
  if (!text) return null;
  const today = toYmd(now);
  if (TODAY_WORDS.has(text)) return today;
  if (YESTERDAY_WORDS.has(text)) return addDays(today, -1);
  if (TOMORROW_WORDS.has(text)) return addDays(today, 1);

  if (isValidYmd(text)) return text;

  let day: number, month: number, year: number;
  const sep = /^(\d{1,2})[/.\- ](\d{1,2})(?:[/.\- ](\d{2}|\d{4}))?$/.exec(text);
  const compact = /^(\d{2})(\d{2})(\d{4}|\d{2})?$/.exec(text);
  const m = sep ?? compact;
  if (!m) return null;
  day = Number(m[1]);
  month = Number(m[2]);
  year = m[3] ? Number(m[3]) : now.getFullYear();
  if (m[3] && m[3].length === 2) year += 2000;
  const ymd = `${year}-${pad(month)}-${pad(day)}`;
  return isValidYmd(ymd) ? ymd : null;
}
