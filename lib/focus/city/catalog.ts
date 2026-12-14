/** Focus City rules on the client (mirrors the server, which decides). Dates "YYYY-MM-DD". */

import type { CatalogTemplate } from "@/services/focus-service";

export const GROUPS = ["home", "learning", "health", "culture", "nature"] as const;
export type CityGroup = (typeof GROUPS)[number];

/** What a full session of `minutes` builds in `group`, given the focus minutes already done. */
export function previewPick(
  templates: CatalogTemplate[],
  group: string,
  minutes: number,
  totalMinutes: number,
): CatalogTemplate | null {
  let best: CatalogTemplate | null = null;
  for (const t of templates) {
    if (t.group_key !== group || t.min_minutes > minutes || t.unlock_minutes > totalMinutes) continue;
    if (!best || t.tier > best.tier) best = t;
  }
  return best;
}

/** The next building of a group still locked (to show what to work towards). */
export function nextUnlock(templates: CatalogTemplate[], group: string, totalMinutes: number): CatalogTemplate | null {
  return (
    templates
      .filter((t) => t.group_key === group && t.unlock_minutes > totalMinutes)
      .sort((a, b) => a.unlock_minutes - b.unlock_minutes)[0] ?? null
  );
}

export type CityPeriod = "day" | "week" | "month" | "year" | "all";

const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);

/** The window of a period around `anchor`, shifted by `step` periods. "all" has no window. */
export function periodWindow(period: CityPeriod, anchor: string, step = 0): { from: string; to: string } | null {
  const a = new Date(ms(anchor));
  switch (period) {
    case "all":
      return null;
    case "day": {
      const d = ymd(ms(anchor) + step * DAY);
      return { from: d, to: d };
    }
    case "week": {
      const monday = ms(anchor) - ((a.getUTCDay() + 6) % 7) * DAY + step * 7 * DAY;
      return { from: ymd(monday), to: ymd(monday + 6 * DAY) };
    }
    case "month": {
      const first = Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + step, 1);
      const last = Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + step + 1, 0);
      return { from: ymd(first), to: ymd(last) };
    }
    case "year": {
      const y = a.getUTCFullYear() + step;
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    }
  }
}
