"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { HABIT_ICONS } from "@/components/focus/habit-icons";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { HABIT_COLORS } from "@/lib/focus/habits";
import { cn } from "@/lib/utils";
import { useSaveHabitMutation } from "@/modules/focus/hooks";
import type { Habit, HabitInput, HabitKind, HabitPeriod } from "@/services/focus-service";

const EMPTY: HabitInput = {
  name: "",
  kind: "check",
  period: "day",
  target: 1,
  unit: "",
  color: HABIT_COLORS[3],
  icon: "sparkles",
  rest_weekdays: [],
  archived: false,
};

/** Ready-made habits to start from (only on create). */
const TEMPLATES: Array<{ key: string; input: Partial<HabitInput> }> = [
  { key: "water", input: { kind: "count", target: 8, icon: "water", color: "#3b82f6" } },
  { key: "read", input: { kind: "duration", target: 20, icon: "book", color: "#8b5cf6" } },
  { key: "gym", input: { kind: "check", period: "week", target: 3, icon: "gym", color: "#ef4444" } },
  { key: "walk", input: { kind: "count", target: 6000, icon: "walk", color: "#22c55e" } },
  { key: "sleep", input: { kind: "check", icon: "sleep", color: "#14b8a6" } },
  { key: "journal", input: { kind: "check", icon: "write", color: "#eab308" } },
];

/** Create or edit a habit. */
export function HabitDialog({
  open,
  orgId,
  habit,
  onClose,
}: {
  open: boolean;
  orgId: string;
  habit?: Habit | null;
  onClose: () => void;
}) {
  const t = useTranslations("focus.habits.form");
  const locale = useLocale();
  const toast = useToast();
  const save = useSaveHabitMutation(orgId);
  const [f, setF] = useState<HabitInput>(EMPTY);

  useEffect(() => {
    if (!open) return;
    setF(
      habit
        ? {
            name: habit.name,
            kind: habit.kind,
            period: habit.period,
            target: habit.target,
            unit: habit.unit,
            color: habit.color || HABIT_COLORS[3],
            icon: habit.icon || "sparkles",
            rest_weekdays: habit.rest_weekdays,
            archived: habit.archived,
          }
        : EMPTY,
    );
  }, [open, habit]);

  const fixedTarget = f.kind === "check" && f.period === "day";
  const maxTarget = f.kind === "check" ? 7 : f.kind === "duration" ? (f.period === "day" ? 1440 : 10080) : 100000;
  // Weekday names, Monday first (0 = Sunday as stored).
  const dayNames = [1, 2, 3, 4, 5, 6, 0].map((d) => ({
    d,
    label: new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { weekday: "short", timeZone: "UTC" }).format(
      new Date(Date.UTC(2026, 10, 29 + d)),
    ),
  }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return;
    const input = {
      ...f,
      name: f.name.trim(),
      unit: f.kind === "duration" ? "" : f.unit.trim(),
      target: fixedTarget ? 1 : Math.min(maxTarget, Math.max(1, f.target)),
    };
    save.mutate(
      { id: habit?.id, input },
      {
        onSuccess: () => {
          toast.success(t("saved"));
          onClose();
        },
        onError: () => toast.error(t("saveError")),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{habit ? t("editTitle") : t("createTitle")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 py-1">
          {!habit ? (
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() =>
                    setF({ ...EMPTY, ...tpl.input, name: t(`templates.${tpl.key}.name`), unit: t(`templates.${tpl.key}.unit`) })
                  }
                  className="rounded-full border border-border px-2.5 py-1 text-xs text-foreground hover:bg-muted"
                >
                  {t(`templates.${tpl.key}.name`)}
                </button>
              ))}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="habit-name">{t("name")}</Label>
            <Input id="habit-name" value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("kind")}</Label>
              <div className="flex gap-1 rounded-full bg-muted p-1">
                {(["check", "count", "duration"] as HabitKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setF({ ...f, kind: k, target: k === "check" ? 1 : f.kind === "check" ? (k === "duration" ? 15 : 2) : f.target })}
                    className={cn(
                      "flex-1 rounded-full px-2 py-1 text-xs font-medium",
                      f.kind === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
                    )}
                  >
                    {t(`kinds.${k}`)}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t("period")}</Label>
              <div className="flex gap-1 rounded-full bg-muted p-1">
                {(["day", "week"] as HabitPeriod[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setF({ ...f, period: p, target: f.kind === "check" && p === "week" ? 3 : f.target })}
                    className={cn(
                      "flex-1 rounded-full px-2 py-1 text-xs font-medium",
                      f.period === p ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
                    )}
                  >
                    {t(`periods.${p}`)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!fixedTarget ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="habit-target">{t(f.kind === "check" ? "timesPerWeek" : "target")}</Label>
                <Input
                  id="habit-target"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={maxTarget}
                  value={f.target}
                  onChange={(e) => setF({ ...f, target: Number(e.target.value) || 1 })}
                />
              </div>
              {f.kind === "count" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="habit-unit">{t("unit")}</Label>
                  <Input id="habit-unit" value={f.unit} maxLength={20} placeholder={t("unitPlaceholder")} onChange={(e) => setF({ ...f, unit: e.target.value })} />
                </div>
              ) : f.kind === "duration" ? (
                <p className="self-end pb-2 text-sm text-muted-foreground">{t("minutes")}</p>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label>{t("restDays")}</Label>
            <div className="flex flex-wrap gap-1.5">
              {dayNames.map(({ d, label }) => {
                const rest = f.rest_weekdays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={rest}
                    onClick={() =>
                      setF({ ...f, rest_weekdays: rest ? f.rest_weekdays.filter((x) => x !== d) : [...f.rest_weekdays, d] })
                    }
                    className={cn(
                      "min-w-11 rounded-lg border px-2 py-1 text-xs capitalize",
                      rest ? "border-transparent bg-muted text-muted-foreground line-through" : "border-border text-foreground",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">{t("restHint")}</p>
          </div>

          <div className="space-y-1.5">
            <Label>{t("look")}</Label>
            <div className="flex flex-wrap gap-2">
              {HABIT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  aria-pressed={f.color === c}
                  onClick={() => setF({ ...f, color: c })}
                  className={cn("h-7 w-7 rounded-full border-2", f.color === c ? "border-foreground" : "border-transparent")}
                  style={{ background: c }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {Object.entries(HABIT_ICONS).map(([key, Icon]) => (
                <button
                  key={key}
                  type="button"
                  aria-label={key}
                  aria-pressed={f.icon === key}
                  onClick={() => setF({ ...f, icon: key })}
                  className={cn("inline-flex h-8 w-8 items-center justify-center rounded-lg border", f.icon === key ? "border-foreground" : "border-border")}
                  style={f.icon === key ? { color: f.color } : undefined}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          {habit ? (
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={f.archived} onChange={(e) => setF({ ...f, archived: e.target.checked })} />
              {t("archived")}
            </label>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!f.name.trim() || save.isPending}>
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
