"use client";

import { useTranslations } from "next-intl";
import { ArrowRight, Flame, Play, Timer } from "lucide-react";

import { HabitCard } from "@/components/focus/habit-card";
import { useNow } from "@/components/focus/use-now";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { useAuthStore } from "@/lib/auth-store";
import { todayYmd } from "@/lib/date/calendar";
import { isRestDay } from "@/lib/focus/habits";
import { formatClock, formatMinutes, remainingAt } from "@/lib/focus/timer";
import { useCheckinMutation, useCurrentSessionQuery, useFocusStatsQuery, useHabitsQuery } from "@/modules/focus/hooks";

/** Home: focus time today and my habits still to do, ticked in place (Life OS M6.3). */
export function FocusToday({ orgId }: { orgId: string }) {
  const t = useTranslations("focus.home");
  const ts = useTranslations("focus.stats");
  const tp = useTranslations("focus.pomodoro");
  const router = useRouter();
  const toast = useToast();
  const today = todayYmd();
  const me = useAuthStore((s) => s.profile?.id ?? "");
  const { data: stats } = useFocusStatsQuery(orgId, today, today);
  const { data: current } = useCurrentSessionQuery();
  const now = useNow(1000, current?.status === "running");
  const { data: habits = [] } = useHabitsQuery(orgId);
  const checkin = useCheckinMutation(orgId);
  const mine = habits.filter((h) => h.created_by === me && !h.archived && !(h.period === "day" && isRestDay(h, today)));
  const todo = mine.filter((h) => !h.period_done);
  const minutes = stats?.days[0]?.focus_minutes ?? 0;

  return (
    <section className="surface-panel rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <Timer className="h-4 w-4" style={{ color: "hsl(var(--module-focus))" }} />
          {t("title")}
        </h2>
        <Button size="sm" variant="ghost" onClick={() => router.push(routes.habits)}>
          {t("allHabits")}
          <ArrowRight className="ml-1 h-4 w-4" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <p className="text-sm text-muted-foreground">
          {t("focusedToday")}{" "}
          <strong className="font-semibold text-foreground">{formatMinutes(minutes, ts("h"), ts("m"))}</strong>
        </p>
        {stats?.streak_days ? (
          <p className="inline-flex items-center gap-1 text-sm font-medium text-orange-600 dark:text-orange-400">
            <Flame className="h-4 w-4" />
            {ts("days", { count: stats.streak_days })}
          </p>
        ) : null}
        <Button size="sm" className="ml-auto" onClick={() => router.push(routes.pomodoro)}>
          {current ? (
            <span className="font-mono tabular-nums">
              {formatClock(remainingAt(current, now))} · {tp(`kinds.${current.kind}`)}
            </span>
          ) : (
            <>
              <Play className="mr-1 h-4 w-4" />
              {t("startFocus")}
            </>
          )}
        </Button>
      </div>

      {mine.length > 0 ? (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            {todo.length ? t("habitsLeft", { count: todo.length, total: mine.length }) : t("habitsAllDone")}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {todo.slice(0, 4).map((h) => (
              <HabitCard
                key={h.id}
                habit={h}
                today={today}
                canEdit
                compact
                onSet={(value) =>
                  checkin.mutate({ id: h.id, date: today, value, today: true }, { onError: () => toast.error(t("checkinError")) })
                }
                onOpen={() => router.push(routes.habits)}
                onEdit={() => router.push(routes.habits)}
                onDelete={() => router.push(routes.habits)}
              />
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          {t("noHabits")}{" "}
          <button type="button" className="text-primary hover:underline" onClick={() => router.push(routes.habits)}>
            {t("addHabit")}
          </button>
        </p>
      )}
    </section>
  );
}
