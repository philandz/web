"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Coffee, Flag, Pause, Play, RotateCcw, Settings2, Sofa, Square, Target, X } from "lucide-react";

import { notify, playChime, unlockAudio } from "@/components/focus/alarm";
import { PomodoroSettingsDialog } from "@/components/focus/pomodoro-settings-dialog";
import { TimerRing } from "@/components/focus/timer-ring";
import { useNow } from "@/components/focus/use-now";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select";
import { usePomodoroSettings } from "@/lib/focus/settings-store";
import { focusDone, formatClock, minutesOf, nextKind, progressAt, remainingAt } from "@/lib/focus/timer";
import { todayYmd } from "@/lib/date/calendar";
import { cn } from "@/lib/utils";
import { useCurrentSessionQuery, useSessionActionMutation, useSessionsQuery } from "@/modules/focus/hooks";
import { useTaskQuery, useTasksQuery } from "@/modules/planner/hooks";
import { useVisibleModules } from "@/modules/workspace/hooks";
import type { SessionKind } from "@/services/focus-service";

const KIND_ICON = {
  focus: Target,
  short_break: Coffee,
  long_break: Sofa,
} as const;
const KINDS: SessionKind[] = ["focus", "short_break", "long_break"];

/** The timer card of /pomodoro: mode, ring, controls, what you work on, today's cycle. */
export function PomodoroTimer({ orgId }: { orgId: string }) {
  const t = useTranslations("focus.pomodoro");
  const toast = useToast();
  const searchParams = useSearchParams();
  const planner = useVisibleModules().has("planner");
  const today = todayYmd();
  const [settings, saveSettings] = usePomodoroSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const { data: current, refetch } = useCurrentSessionQuery();
  const { data: todaySessions = [] } = useSessionsQuery(orgId, today, today);
  const { data: tasks = [] } = useTasksQuery(orgId, { view: "today" }, planner);
  const act = useSessionActionMutation();

  const [mode, setMode] = useState<SessionKind>("focus");
  const [taskId, setTaskId] = useState(searchParams.get("task") ?? "");
  const [label, setLabel] = useState(searchParams.get("label") ?? "");

  const running = current?.status === "running";
  const now = useNow(1000, running);
  const kind = current?.kind ?? mode;
  const total = (current?.planned_minutes ?? minutesOf(mode, settings)) * 60;
  const remaining = current ? remainingAt(current, now) : total;
  const progress = current ? progressAt(current, now) : 0;
  const doneToday = focusDone(todaySessions);
  const cycle = doneToday % settings.longEvery;
  const otherOrg = Boolean(current && current.org_id !== orgId);

  // A task picked from elsewhere (?task=) may not be due today: read it on its own.
  const listed = tasks.find((x) => x.id === taskId);
  const { data: picked } = useTaskQuery(taskId || null, planner && !listed);
  const options = useMemo(
    () => [...(picked && !listed ? [picked] : []), ...tasks].filter((x) => x.status === "open"),
    [picked, listed, tasks],
  );
  const taskTitle = (listed ?? picked)?.title ?? "";
  const workingOn = current ? current.label : taskTitle || label;

  function start(k: SessionKind) {
    unlockAudio();
    act.mutate(
      {
        action: "start",
        orgId,
        input: {
          kind: k,
          planned_minutes: minutesOf(k, settings),
          task_id: k === "focus" ? taskId : "",
          label: k === "focus" ? (taskTitle || label).trim() : "",
        },
      },
      { onError: () => toast.error(t("startError")) },
    );
  }

  // End of a session while this page is open: chime, notify, pick (and maybe start) the next one.
  const ended = useRef<string | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  useEffect(() => {
    if (!current || !running || remaining > 0 || ended.current === current.id) return;
    ended.current = current.id;
    const s = settingsRef.current;
    if (s.sound) playChime();
    const finishedFocus = current.kind === "focus";
    notify(
      finishedFocus ? t("endFocusTitle") : t("endBreakTitle"),
      finishedFocus ? t("endFocusBody") : t("endBreakBody"),
    );
    const next = nextKind(current.kind, doneToday + (finishedFocus ? 1 : 0), s);
    setMode(next);
    // The server closes it at its planned length; reading it again gets the final state.
    void refetch().then(() => {
      if ((next === "focus" && s.autoStartFocus) || (next !== "focus" && s.autoStartBreaks)) start(next);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, running, remaining]);

  // The tab title shows the countdown, so it can be followed from another tab.
  useEffect(() => {
    if (!current) return;
    const prev = document.title;
    document.title = `${formatClock(remaining)} · ${t(`kinds.${current.kind}`)}`;
    return () => {
      document.title = prev;
    };
  }, [current, remaining, t]);

  function toggle() {
    if (!current) return start(mode);
    if (current.status === "running") act.mutate({ action: "pause", id: current.id });
    else act.mutate({ action: "resume", id: current.id });
  }

  // Space starts or pauses, unless typing.
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      if (e.code !== "Space" || el?.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      e.preventDefault();
      toggleRef.current();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const KindIcon = KIND_ICON[kind];
  const colorVar = kind === "focus" ? "--module-focus" : "--module-finance";

  return (
    <section className="surface-panel rounded-2xl p-5 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <div role="tablist" aria-label={t("modeLabel")} className="flex gap-1 rounded-full bg-muted p-1">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              disabled={Boolean(current)}
              onClick={() => setMode(k)}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm font-medium transition",
                kind === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                current && kind !== k && "opacity-50",
              )}
            >
              {t(`kinds.${k}`)}
            </button>
          ))}
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="h-9 w-9 p-0"
          aria-label={t("settings.title")}
          onClick={() => setSettingsOpen(true)}
        >
          <Settings2 className="h-5 w-5" />
        </Button>
      </div>

      <div className="mx-auto mt-6 max-w-[300px]">
        <TimerRing progress={progress} colorVar={colorVar}>
          <KindIcon className="mb-2 h-6 w-6" style={{ color: `hsl(var(${colorVar}))` }} />
          <span
            className="font-mono text-6xl font-semibold tabular-nums tracking-tight text-foreground"
            aria-live="off"
          >
            {formatClock(remaining)}
          </span>
          <span className="mt-2 text-sm text-muted-foreground">
            {current?.status === "paused" ? t("paused") : current ? t("running") : t("ready", { minutes: total / 60 })}
          </span>
        </TimerRing>
      </div>

      <div
        className="mt-5 flex items-center justify-center gap-2"
        aria-label={t("cycle", { done: cycle, total: settings.longEvery })}
      >
        {Array.from({ length: settings.longEvery }, (_, i) => (
          <span
            key={i}
            className={cn("h-2.5 w-2.5 rounded-full", i < cycle ? "" : "bg-muted")}
            style={i < cycle ? { background: "hsl(var(--module-focus))" } : undefined}
          />
        ))}
        <span className="ml-2 text-xs text-muted-foreground">{t("doneToday", { count: doneToday })}</span>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        {!current ? (
          <Button size="lg" className="min-w-40" onClick={() => start(mode)} disabled={act.isPending}>
            <Play className="mr-2 h-5 w-5" />
            {t("start")}
          </Button>
        ) : (
          <>
            <Button size="lg" className="min-w-40" onClick={toggle} disabled={act.isPending}>
              {current.status === "running" ? <Pause className="mr-2 h-5 w-5" /> : <Play className="mr-2 h-5 w-5" />}
              {current.status === "running" ? t("pause") : t("resume")}
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => act.mutate({ action: "finish", id: current.id })}
              disabled={act.isPending}
            >
              {current.kind === "focus" ? <Flag className="mr-2 h-4 w-4" /> : <Square className="mr-2 h-4 w-4" />}
              {current.kind === "focus" ? t("finishEarly") : t("endBreak")}
            </Button>
            <Button
              size="lg"
              variant="ghost"
              aria-label={t("cancel")}
              title={t("cancel")}
              onClick={() => act.mutate({ action: "cancel", id: current.id })}
              disabled={act.isPending}
            >
              <X className="h-5 w-5" />
            </Button>
          </>
        )}
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">{t("spaceHint")}</p>

      {otherOrg ? (
        <p className="mt-4 rounded-xl bg-muted p-3 text-center text-sm text-muted-foreground">{t("otherOrg")}</p>
      ) : null}

      <div className="mx-auto mt-6 max-w-md space-y-2">
        {current ? (
          workingOn ? (
            <p className="text-center text-sm text-foreground">
              <span className="text-muted-foreground">{t("workingOn")} </span>
              <strong className="font-medium">{workingOn}</strong>
            </p>
          ) : null
        ) : mode === "focus" ? (
          <>
            {planner && options.length > 0 ? (
              <SelectNative value={taskId} onValueChange={setTaskId} aria-label={t("pickTask")}>
                <option value="">{t("noTask")}</option>
                {options.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
              </SelectNative>
            ) : null}
            {!taskId ? (
              <Input
                value={label}
                maxLength={200}
                placeholder={t("labelPlaceholder")}
                aria-label={t("labelPlaceholder")}
                onChange={(e) => setLabel(e.target.value)}
              />
            ) : null}
          </>
        ) : (
          <p className="text-center text-sm text-muted-foreground">
            {t(`breakTip.${mode}`)}{" "}
            <button
              type="button"
              className="inline-flex items-center gap-1 text-primary hover:underline"
              onClick={() => setMode("focus")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t("skipBreak")}
            </button>
          </p>
        )}
      </div>

      <PomodoroSettingsDialog
        open={settingsOpen}
        settings={settings}
        onSave={saveSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </section>
  );
}
