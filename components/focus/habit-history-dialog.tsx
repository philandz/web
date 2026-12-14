"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Flame, Trophy } from "lucide-react";

import { useGoalText } from "@/components/focus/habit-card";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { addDays, formatDmy } from "@/lib/date/calendar";
import { completionRate, heatmap } from "@/lib/focus/habits";
import { cn } from "@/lib/utils";
import { useCheckinMutation, useHabitHistoryQuery } from "@/modules/focus/hooks";
import type { Habit } from "@/services/focus-service";

const OPACITY = [0, 0.3, 0.5, 0.75, 1];

/** A year of one habit, GitHub style. Tapping a day edits it (backfill). */
export function HabitHistoryDialog({
  habit,
  orgId,
  today,
  canEdit,
  onClose,
}: {
  habit: Habit | null;
  orgId: string;
  today: string;
  canEdit: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("focus.habits.historyDialog");
  const goal = useGoalText();
  const locale = useLocale();
  const toast = useToast();
  const from = addDays(today, -364);
  const { data, isLoading } = useHabitHistoryQuery(habit?.id ?? null, from, today);
  const checkin = useCheckinMutation(orgId);
  const h = data?.habit ?? habit;
  const checkins = useMemo(() => data?.checkins ?? [], [data]);
  const weeks = useMemo(() => (h ? heatmap(h, checkins, from, today) : []), [h, checkins, from, today]);
  const [day, setDay] = useState<string | null>(null);
  const [value, setValue] = useState("");

  useEffect(() => {
    setDay(null);
  }, [habit?.id]);

  if (!habit || !h) return null;
  const color = h.color || "hsl(var(--module-focus))";
  const rate30 = completionRate(h, checkins, addDays(today, -29), today);
  const dayValue = (d: string) => checkins.find((c) => c.date === d)?.value ?? 0;
  const months = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { month: "short", timeZone: "UTC" });

  function set(d: string, v: number) {
    checkin.mutate(
      { id: h!.id, date: d, value: v, today: d === today },
      { onError: () => toast.error(t("saveError")), onSuccess: () => setDay(null) },
    );
  }

  return (
    <Dialog open={Boolean(habit)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{h.name}</DialogTitle>
        </DialogHeader>
        <p className="-mt-2 text-sm text-muted-foreground">{goal(h)}</p>

        <div className="grid grid-cols-3 gap-3 py-2">
          <div>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Flame className="h-3.5 w-3.5" /> {t("current")}
            </p>
            <p className="text-lg font-semibold tabular-nums">{h.streak}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Trophy className="h-3.5 w-3.5" /> {t("best")}
            </p>
            <p className="text-lg font-semibold tabular-nums">{h.best_streak}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("rate30")}</p>
            <p className="text-lg font-semibold tabular-nums">{Math.round(rate30 * 100)}%</p>
          </div>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="inline-flex gap-[3px]">
              {weeks.map((w, i) => (
                <div key={w[0].date} className="flex flex-col gap-[3px]">
                  <span className="h-3 text-[9px] leading-3 text-muted-foreground">
                    {w.some((c) => c.date.endsWith("-01")) || i === 0 ? months.format(new Date(`${w.find((c) => c.date.endsWith("-01"))?.date ?? w[0].date}T00:00:00Z`)) : ""}
                  </span>
                  {w.map((c) => (
                    <button
                      key={c.date}
                      type="button"
                      disabled={c.blank || !canEdit}
                      title={c.blank ? undefined : `${formatDmy(c.date)}: ${c.value}`}
                      onClick={() => {
                        if (h.kind === "check") return set(c.date, c.value > 0 ? 0 : 1);
                        setDay(c.date);
                        setValue(String(c.value || ""));
                      }}
                      className={cn(
                        "h-3 w-3 rounded-[3px]",
                        c.blank ? "invisible" : c.level === 0 ? "bg-muted" : "",
                        c.rest && c.level === 0 && "opacity-40",
                        day === c.date && "ring-2 ring-foreground",
                      )}
                      style={c.level > 0 ? { background: color, opacity: OPACITY[c.level] } : undefined}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
        <p className="text-xs text-muted-foreground">{canEdit ? t("tapHint") : t("readOnly")}</p>

        {day ? (
          <form
            className="flex flex-wrap items-end gap-2 rounded-xl border border-border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              set(day, Math.max(0, Number(value) || 0));
            }}
          >
            <label className="flex-1 space-y-1 text-sm">
              <span className="text-muted-foreground">{t("valueOn", { date: formatDmy(day) })}</span>
              <Input type="number" min={0} inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
            </label>
            <Button type="submit" disabled={checkin.isPending}>
              {t("save")}
            </Button>
            {dayValue(day) > 0 ? (
              <Button type="button" variant="outline" onClick={() => set(day, 0)}>
                {t("clear")}
              </Button>
            ) : null}
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
