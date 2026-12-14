/** Week/month periods for /review (Life OS M5.1). Weeks start on Monday. Dates "YYYY-MM-DD". */

export type PeriodKind = "week" | "month";

export interface Period {
  kind: PeriodKind;
  from: string;
  to: string;
}

const DAY = 86_400_000;
const ms = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);
const ymdOf = (t: number) => new Date(t).toISOString().slice(0, 10);

/** The period containing `today`, moved `offset` periods (−1 = previous). */
export function periodOf(kind: PeriodKind, today: string, offset = 0): Period {
  if (kind === "week") {
    const t = ms(today);
    const dow = (new Date(t).getUTCDay() + 6) % 7; // Monday = 0
    const start = t - dow * DAY + offset * 7 * DAY;
    return { kind, from: ymdOf(start), to: ymdOf(start + 6 * DAY) };
  }
  const [y, m] = today.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + offset, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  return { kind, from: ymdOf(first.getTime()), to: ymdOf(last.getTime()) };
}

/** The same kind of period just before. */
export function previous(p: Period): Period {
  return periodOf(p.kind, p.from, -1);
}

/** Percentage change, null when there is nothing to compare with. */
export function change(current: number, before: number): number | null {
  if (!before) return null;
  return ((current - before) / Math.abs(before)) * 100;
}

/** Unix seconds inside the period (local Vietnam days). */
export function inPeriod(unixSeconds: number, p: Period): boolean {
  if (!unixSeconds) return false;
  const vn = new Date(unixSeconds * 1000 + 7 * 3_600_000).toISOString().slice(0, 10);
  return vn >= p.from && vn <= p.to;
}
