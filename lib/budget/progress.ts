export type ProgressStatus = "ok" | "warn" | "over";

/** Mirrors insight's period summary: WARN from 80% of plan, OVER above 100%. */
export function progressStatus(spent: number, planned: number): ProgressStatus {
  if (planned <= 0) return spent > 0 ? "over" : "ok";
  const pct = (spent / planned) * 100;
  if (pct > 100) return "over";
  if (pct >= 80) return "warn";
  return "ok";
}

export function progressPct(spent: number, planned: number): number {
  if (planned <= 0) return spent > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, (spent / planned) * 100));
}

/**
 * How far through a period `today` is, 0–100, counting today as elapsed: day 9 of a 30-day
 * period is 30. The pace mark on a progress bar sits here (ADR-0006, canvas "Tài chính").
 */
export function periodPacePct(from: string, to: string, today: string): number {
  const day = (ymd: string) => Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10)) / 86_400_000;
  const total = day(to) - day(from) + 1;
  if (!(total > 0)) return 0;
  return Math.max(0, Math.min(100, ((day(today) - day(from) + 1) / total) * 100));
}
