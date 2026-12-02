/** Date calculators for /tools. Dates are "YYYY-MM-DD", counted in whole days (UTC). */

const DAY = 86_400_000;
const ms = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);
export const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(ms(s));

export function daysBetween(a: string, b: string): number {
  return Math.round((ms(b) - ms(a)) / DAY);
}

export function addDaysUtc(ymd: string, days: number): string {
  return new Date(ms(ymd) + days * DAY).toISOString().slice(0, 10);
}

/** Working days (Mon–Fri) from a to b, both included. */
export function workingDays(a: string, b: string): number {
  const [from, to] = a <= b ? [a, b] : [b, a];
  let n = 0;
  for (let t = ms(from); t <= ms(to); t += DAY) {
    const wd = new Date(t).getUTCDay();
    if (wd !== 0 && wd !== 6) n++;
  }
  return n;
}

/** Same day `n` months after `ymd`, clamped to the month's end (31/08 + 6 → 28/02). */
function addMonthsClamped(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${String(ny).padStart(4, "0")}-${String(nm).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** Full years, months and days from `birth` to `on` (months counted with month-end clamping). */
export function age(birth: string, on: string): { years: number; months: number; days: number } {
  let months = 0;
  // Whole months first (fast path by year), then the remaining days.
  const [by] = birth.split("-").map(Number);
  const [y] = on.split("-").map(Number);
  months = Math.max(0, (y - by - 1) * 12);
  while (addMonthsClamped(birth, months + 1) <= on) months++;
  const base = addMonthsClamped(birth, months);
  return { years: Math.floor(months / 12), months: months % 12, days: daysBetween(base, on) };
}
