"use client";

import { useTranslations } from "next-intl";
import { Check, Flame, Minus, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";

import { habitIcon } from "@/components/focus/habit-icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { dayMet, isRestDay, periodProgress, stepValue } from "@/lib/focus/habits";
import { cn } from "@/lib/utils";
import type { Habit } from "@/services/focus-service";

/** "8 ly / ngày", "3 lần / tuần", "Mỗi ngày". */
export function useGoalText() {
  const t = useTranslations("focus.habits.goal");
  return (h: Pick<Habit, "kind" | "period" | "target" | "unit">) =>
    t(`${h.kind}_${h.period}`, { target: h.target.toLocaleString("vi-VN"), unit: h.unit || t("times") });
}

/** One habit: today's value in one tap, the streak and the last 7 days. */
export function HabitCard({
  habit: h,
  today,
  canEdit,
  onSet,
  onOpen,
  onEdit,
  onDelete,
  compact,
}: {
  habit: Habit;
  today: string;
  canEdit: boolean;
  onSet: (value: number) => void;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  compact?: boolean;
}) {
  const t = useTranslations("focus.habits");
  const goal = useGoalText();
  const Icon = habitIcon(h.icon);
  const color = h.color || "hsl(var(--module-focus))";
  const rest = h.period === "day" && isRestDay(h, today);
  const done = h.kind === "check" && h.period === "day" ? h.today_value > 0 : h.period_done;
  const unit = h.kind === "duration" ? t("minShort") : h.unit;

  return (
    <article className={cn("surface-panel rounded-2xl p-4", h.archived && "opacity-60")}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color }}
          aria-label={t("history")}
        >
          <Icon className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className="block max-w-full truncate text-left font-medium text-foreground hover:underline">
            {h.name}
          </button>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span>{goal(h)}</span>
            {h.streak > 0 ? (
              <span className="inline-flex items-center gap-0.5 font-medium text-warn" title={t("bestStreak", { count: h.best_streak })}>
                <Flame className="h-3.5 w-3.5" />
                {h.period === "week" ? t("streakWeeks", { count: h.streak }) : t("streakDays", { count: h.streak })}
              </span>
            ) : null}
            {rest ? <span>· {t("restToday")}</span> : null}
          </p>
        </div>

        {h.kind === "check" ? (
          <button
            type="button"
            disabled={!canEdit || h.archived}
            onClick={() => onSet(stepValue(h, 1))}
            aria-pressed={h.today_value > 0}
            aria-label={h.today_value > 0 ? t("undoToday") : t("doneToday")}
            className={cn(
              "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition",
              h.today_value > 0 ? "text-white" : "text-muted-foreground hover:bg-muted",
              (!canEdit || h.archived) && "cursor-not-allowed opacity-60",
            )}
            style={h.today_value > 0 ? { background: color, borderColor: color } : { borderColor: color }}
          >
            <Check className="h-5 w-5" />
          </button>
        ) : (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={!canEdit || h.archived || h.today_value <= 0}
              onClick={() => onSet(stepValue(h, -1))}
              aria-label={t("less")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-muted disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-12 text-center text-sm font-semibold tabular-nums text-foreground">
              {h.today_value.toLocaleString("vi-VN")}
              {unit ? <span className="ml-0.5 text-xs font-normal text-muted-foreground">{unit}</span> : null}
            </span>
            <button
              type="button"
              disabled={!canEdit || h.archived}
              onClick={() => onSet(stepValue(h, 1))}
              aria-label={t("more")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white disabled:opacity-40"
              style={{ background: color }}
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        )}

        {canEdit && !compact ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="rounded-lg p-1 text-muted-foreground hover:bg-muted" aria-label={t("actions")}>
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <Pencil className="mr-2 h-4 w-4" />
                {t("edit")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onDelete} className="text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                {t("delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      {!compact ? (
        <div className="mt-3 space-y-2">
          {h.kind !== "check" || h.period === "week" ? (
            <div className="space-y-1">
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full transition-all" style={{ width: `${periodProgress(h) * 100}%`, background: color }} />
              </div>
              <p className="text-[11px] text-muted-foreground">
                {done
                  ? t("goalDone")
                  : t(h.period === "week" ? "thisWeek" : "todayProgress", {
                      value: h.period_value.toLocaleString("vi-VN"),
                      target: h.target.toLocaleString("vi-VN"),
                    })}
              </p>
            </div>
          ) : null}
          {/* A small chart: one named image for screen readers, the bars themselves hidden. */}
          <div
            className="flex gap-1"
            role="img"
            aria-label={t("last7Summary", {
              label: t("last7"),
              met: h.last7.filter((v) => dayMet(h, v)).length,
              total: h.last7.length,
            })}
          >
            {h.last7.map((v, i) => (
              <span
                key={i}
                aria-hidden="true"
                className={cn("h-1.5 flex-1 rounded-full", dayMet(h, v) ? "" : v > 0 ? "opacity-40" : "bg-muted")}
                style={v > 0 ? { background: color } : undefined}
              />
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}
