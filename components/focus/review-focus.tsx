"use client";

import { useQueries } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Repeat2, Timer } from "lucide-react";

import { CityCard } from "@/components/focus/city/city-card";
import { habitIcon } from "@/components/focus/habit-icons";
import { useAuthStore } from "@/lib/auth-store";
import { todayYmd } from "@/lib/date/calendar";
import { completionRate } from "@/lib/focus/habits";
import { formatMinutes } from "@/lib/focus/timer";
import { focusKeys } from "@/lib/query-keys";
import { useFocusStatsQuery, useHabitsQuery } from "@/modules/focus/hooks";
import { habitService } from "@/services/focus-service";

/** /review: focus time of the period and how my habits went (Life OS M6.3). */
export function ReviewFocus({ orgId, from, to }: { orgId: string; from: string; to: string }) {
  const t = useTranslations("dashboard.review");
  const ts = useTranslations("focus.stats");
  const me = useAuthStore((s) => s.profile?.id ?? "");
  // Days after today are not over yet: they don't count against a habit.
  const today = todayYmd();
  const end = to > today ? today : to;
  const { data: stats } = useFocusStatsQuery(orgId, from, to);
  const { data: habits = [] } = useHabitsQuery(orgId);
  const mine = habits.filter((h) => h.created_by === me && !h.archived).slice(0, 8);
  const histories = useQueries({
    queries: mine.map((h) => ({
      queryKey: focusKeys.history(h.id, from, end),
      queryFn: () => habitService.history(h.id, from, end),
      enabled: end >= from,
    })),
  });

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="surface-panel space-y-3 rounded-2xl p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <Timer className="h-4 w-4" style={{ color: "hsl(var(--module-focus))" }} />
          {t("focusTitle")}
        </h2>
        {!stats?.sessions ? (
          <p className="text-sm text-muted-foreground">{t("focusNone")}</p>
        ) : (
          <>
            <p className="text-sm text-foreground">
              {t("focusMinutes", { time: formatMinutes(stats.total_minutes, ts("h"), ts("m")), count: stats.sessions })}
            </p>
            <ul className="space-y-1 text-sm">
              {stats.top.slice(0, 5).map((x) => (
                <li key={x.task_id || x.label} className="flex gap-2">
                  <span className="min-w-0 flex-1 truncate text-foreground">{x.label || ts("untitled")}</span>
                  <span className="tabular-nums text-muted-foreground">{formatMinutes(x.focus_minutes, ts("h"), ts("m"))}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="surface-panel space-y-3 rounded-2xl p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <Repeat2 className="h-4 w-4" style={{ color: "hsl(var(--module-focus))" }} />
          {t("habitsTitle")}
        </h2>
        {mine.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("habitsNone")}</p>
        ) : (
          <ul className="space-y-2">
            {mine.map((h, i) => {
              const Icon = habitIcon(h.icon);
              const rate = end >= from ? completionRate(h, histories[i]?.data?.checkins ?? [], from, end) : 0;
              const color = h.color || "hsl(var(--module-focus))";
              return (
                <li key={h.id} className="space-y-1">
                  <div className="flex items-center gap-2 text-sm">
                    <Icon className="h-4 w-4 shrink-0" style={{ color }} />
                    <span className="min-w-0 flex-1 truncate text-foreground">{h.name}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {t("habitRate", { percent: Math.round(rate * 100) })}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full" style={{ width: `${rate * 100}%`, background: color }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <div className="lg:col-span-2">
        <CityCard orgId={orgId} from={from} to={end >= from ? end : from} title={t("cityTitle")} />
      </div>
    </div>
  );
}
