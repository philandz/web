"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Coffee, Flag, Maximize2, Minimize2, Pause, Play, RotateCcw, Settings2, Sofa, Square, Target, Volume2, VolumeX } from "lucide-react";

import { notify, playChime, unlockAudio } from "@/components/focus/alarm";
import { BuildingSvg } from "@/components/focus/city/building-svg";
import { CITY_DURATIONS, CityPlanner, GiveUpDialog, specFor } from "@/components/focus/city/city-pomodoro";
import { SessionResultDialog } from "@/components/focus/focus-result";
import { PomodoroSettingsDialog } from "@/components/focus/pomodoro-settings-dialog";
import { TimerRing } from "@/components/focus/timer-ring";
import { useNow } from "@/components/focus/use-now";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover } from "@/components/ui/popover";
import { SelectNative } from "@/components/ui/select";
import { usePomodoroSettings } from "@/lib/focus/settings-store";
import {
  AMBIENT_KINDS,
  focusDone,
  formatClock,
  minutesOf,
  nextKind,
  progressAt,
  remainingAt,
  resumesIn,
  snapMinutes,
} from "@/lib/focus/timer";
import { todayYmd } from "@/lib/date/calendar";
import { cn } from "@/lib/utils";
import {
  useCatalogQuery,
  useCityEnabled,
  useCurrentSessionQuery,
  useFocusPrefsQuery,
  useSessionActionMutation,
  useSessionsQuery,
  useUpdatePrefsMutation,
} from "@/modules/focus/hooks";
import { useTaskQuery, useTasksQuery } from "@/modules/planner/hooks";
import { useVisibleModules } from "@/modules/workspace/hooks";
import type { FocusSession, SessionKind } from "@/services/focus-service";

const KIND_ICON = {
  focus: Target,
  short_break: Coffee,
  long_break: Sofa,
} as const;
const KINDS: SessionKind[] = ["focus", "short_break", "long_break"];

/** Typing in a field, or a dialog is open: keyboard shortcuts stay out of the way. */
function busyTarget(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  return Boolean(el?.closest("input, textarea, select, [contenteditable=true], [role=dialog]"));
}

/**
 * The timer card of /pomodoro. Before a session: what it will be (mode, building, task), then Start.
 * During one: the clock, the building growing, pause (limited with the city) and give up. "Focus
 * mode" shows only that, full screen.
 */
export function PomodoroTimer({ orgId }: { orgId: string }) {
  const t = useTranslations("focus.pomodoro");
  const toast = useToast();
  const searchParams = useSearchParams();
  const planner = useVisibleModules().has("planner");
  const today = todayYmd();
  const [settings, saveSettings] = usePomodoroSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [zen, setZen] = useState(false);

  const { data: current, refetch } = useCurrentSessionQuery();
  const { data: todaySessions = [] } = useSessionsQuery(orgId, today, today);
  const { data: tasks = [] } = useTasksQuery(orgId, { view: "today" }, planner);
  const act = useSessionActionMutation();

  const [mode, setMode] = useState<SessionKind>("focus");

  // Focus City (M6b): group, duration, strict mode, the building of the session.
  const city = useCityEnabled();
  const { data: prefs } = useFocusPrefsQuery(city);
  const { data: catalog } = useCatalogQuery(orgId, city);
  const savePrefs = useUpdatePrefsMutation();
  const [group, setGroup] = useState<string | null>(null);
  const groupKey = group ?? prefs?.default_group ?? "home";
  const [gaveUp, setGaveUp] = useState<FocusSession | null>(null);
  const [confirmStop, setConfirmStop] = useState(false);
  // One focus length for both the duration chips and the settings: the city snaps it to its steps.
  const plannedOf = (k: SessionKind) =>
    city && k === "focus" ? snapMinutes(settings.focus, CITY_DURATIONS) : minutesOf(k, settings);
  const [taskId, setTaskId] = useState(searchParams.get("task") ?? "");
  const [label, setLabel] = useState(searchParams.get("label") ?? "");

  const running = current?.status === "running";
  const limitedPause = current?.status === "paused" && Boolean(current.pause_resumes_at);
  const now = useNow(1000, running || limitedPause);
  const kind = current?.kind ?? mode;
  const total = (current?.planned_minutes ?? plannedOf(mode)) * 60;
  const remaining = current ? remainingAt(current, now) : total;
  const progress = current ? progressAt(current, now) : 0;
  const resumeIn = current ? resumesIn(current, now) : null;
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
          planned_minutes: plannedOf(k),
          task_id: k === "focus" ? taskId : "",
          label: k === "focus" ? (taskTitle || label).trim() : "",
          group_key: city && k === "focus" ? groupKey : undefined,
        },
      },
      { onError: () => toast.error(t("startError")) },
    );
  }

  // End of a session while this page is open: chime, notify, pick (and maybe start) the next one.
  // How it ended (the building) is shown by FocusResultHost, which also covers other pages.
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
    setZen(false);
    // The server closes it at its planned length; reading it again gets the final state.
    void refetch().then(() => {
      if ((next === "focus" && s.autoStartFocus) || (next !== "focus" && s.autoStartBreaks)) start(next);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, running, remaining]);

  // A limited pause resumes by itself on the server: read it again when that moment comes.
  useEffect(() => {
    if (resumeIn === 0) void refetch();
  }, [resumeIn, refetch]);

  // The tab title shows the countdown, so it can be followed from another tab.
  useEffect(() => {
    if (!current) return;
    const prev = document.title;
    document.title = `${formatClock(remaining)} · ${t(`kinds.${current.kind}`)}`;
    return () => {
      document.title = prev;
    };
  }, [current, remaining, t]);

  const cityFocus = city && current?.kind === "focus";
  const canPause = !current || current.status !== "running" || (current.pauses_left ?? -1) !== 0;

  function toggle() {
    if (!current) return start(mode);
    if (current.status === "running") {
      if (canPause) act.mutate({ action: "pause", id: current.id });
      else toast.info(t("pauseUsed"));
    } else act.mutate({ action: "resume", id: current.id });
  }

  /** ✕ / Give up: always asks for a focus session; a break just ends. */
  function stop() {
    if (!current) return;
    if (current.kind !== "focus") act.mutate({ action: "finish", id: current.id });
    else setConfirmStop(true);
  }
  function confirmGiveUp() {
    if (!current) return;
    setConfirmStop(false);
    setZen(false);
    act.mutate({ action: "cancel", id: current.id }, { onSuccess: (s) => s.building && setGaveUp(s) });
  }

  // Space starts or pauses; F toggles focus mode; Esc leaves it.
  const keysRef = useRef({ toggle, setZen });
  keysRef.current = { toggle, setZen };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code === "Escape") return keysRef.current.setZen(false);
      if (busyTarget(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === "Space") {
        e.preventDefault();
        keysRef.current.toggle();
      } else if (e.code === "KeyF") {
        keysRef.current.setZen((z) => !z);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // What the city shows in the ring: the site of the running session, or what a start would build.
  const siteSpec = useMemo(() => {
    if (!city || kind !== "focus") return null;
    if (current) return specFor(catalog, current.group_key || "home", current.planned_minutes, current.id);
    const m = plannedOf("focus");
    return specFor(catalog, groupKey, m, `${groupKey}-${m}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, kind, current, catalog, groupKey, settings]);

  const KindIcon = KIND_ICON[kind];
  const colorVar = kind === "focus" ? "--module-focus" : "--module-finance";
  const status = current?.status === "paused" ? t("paused") : current ? t("running") : t("ready", { minutes: total / 60 });

  const face = (big: boolean) => (
    <TimerRing progress={progress} colorVar={colorVar} size={big ? 440 : 320} stroke={big ? 16 : 14}>
      {siteSpec ? (
        <BuildingSvg
          spec={siteSpec}
          stage={current ? progress : 1}
          className={cn(big ? "mb-2 h-44 w-64 md:h-52 md:w-72" : "mb-1 h-28 w-44 md:h-32 md:w-52", !current && "opacity-60")}
          label={t("siteLabel")}
        />
      ) : (
        <KindIcon className="mb-2 h-6 w-6" style={{ color: `hsl(var(${colorVar}))` }} />
      )}
      <span
        className={cn(
          "font-mono font-semibold tabular-nums tracking-tight text-foreground",
          big ? "text-6xl md:text-7xl" : siteSpec ? "text-4xl md:text-5xl" : "text-6xl",
        )}
        aria-live="off"
      >
        {formatClock(remaining)}
      </span>
      <span className="mt-2 text-sm text-muted-foreground">{status}</span>
    </TimerRing>
  );

  const runningControls = current ? (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {/* Out of pauses: no dead button, the line below says why. */}
        {canPause ? (
          <Button size="lg" className="min-w-40" onClick={toggle} disabled={act.isPending}>
            {current.status === "running" ? <Pause className="mr-2 h-5 w-5" /> : <Play className="mr-2 h-5 w-5" />}
            {current.status === "running" ? t("pause") : t("resume")}
          </Button>
        ) : null}
        {/* Focus City: a focus session ends on time (no early finish); breaks may end early. */}
        {!cityFocus ? (
          <Button
            size="lg"
            variant="outline"
            onClick={() => act.mutate({ action: "finish", id: current.id })}
            disabled={act.isPending}
          >
            {current.kind === "focus" ? <Flag className="mr-2 h-4 w-4" /> : <Square className="mr-2 h-4 w-4" />}
            {current.kind === "focus" ? t("finishEarly") : t("endBreak")}
          </Button>
        ) : null}
        {current.kind === "focus" ? (
          <Button size="lg" variant="ghost" className="text-muted-foreground" onClick={stop} disabled={act.isPending}>
            {t("giveUp")}
          </Button>
        ) : null}
      </div>
      {resumeIn !== null ? (
        <p className="text-xs text-muted-foreground" role="status">
          {t("resumesIn", { time: formatClock(resumeIn) })}
        </p>
      ) : (current.pauses_left ?? -1) >= 0 && current.kind === "focus" ? (
        <p className="text-xs text-muted-foreground">{t("pausesLeft", { count: current.pauses_left ?? 0 })}</p>
      ) : null}
    </div>
  ) : null;

  return (
    <section className="surface-panel rounded-2xl p-4 md:p-6">
      <div className="flex items-center justify-between gap-2">
        <div role="tablist" aria-label={t("modeLabel")} className="flex min-w-0 gap-0.5 rounded-full bg-muted p-1">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              disabled={Boolean(current)}
              onClick={() => setMode(k)}
              className={cn(
                "whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition sm:px-3 sm:text-sm",
                kind === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                current && kind !== k && "opacity-50",
              )}
            >
              {t(`kinds.${k}`)}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 items-center">
          <AmbientButton />
          <IconButton label={t("zen")} onClick={() => setZen(true)}>
            <Maximize2 className="h-[18px] w-[18px]" />
          </IconButton>
          <IconButton label={t("settings.title")} onClick={() => setSettingsOpen(true)}>
            <Settings2 className="h-5 w-5" />
          </IconButton>
        </div>
      </div>

      <div className="mx-auto mt-5 max-w-[320px]">{face(false)}</div>

      <div
        className="mt-4 flex items-center justify-center gap-2"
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

      {otherOrg ? (
        <p className="mt-4 rounded-xl bg-muted p-3 text-center text-sm text-muted-foreground">{t("otherOrg")}</p>
      ) : null}

      <div className="mx-auto mt-5 max-w-md space-y-3">
        {current ? (
          <>
            {workingOn ? (
              <p className="text-center text-sm text-foreground">
                <span className="text-muted-foreground">{t("workingOn")} </span>
                <strong className="font-medium">{workingOn}</strong>
              </p>
            ) : null}
            {runningControls}
          </>
        ) : mode === "focus" ? (
          <>
            {/* First what the session will be, then Start. */}
            {city ? (
              <CityPlanner
                catalog={catalog}
                group={groupKey}
                onGroup={setGroup}
                minutes={plannedOf("focus")}
                onMinutes={(m) => saveSettings({ ...settings, focus: m })}
                strict={prefs?.strict_mode ?? false}
                onStrict={(on) => savePrefs.mutate({ strict_mode: on, default_group: groupKey })}
              />
            ) : null}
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
            <StartButton onClick={() => start(mode)} disabled={act.isPending} label={t("start")} />
          </>
        ) : (
          <>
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
            <StartButton onClick={() => start(mode)} disabled={act.isPending} label={t("start")} />
          </>
        )}
        {/* Keyboard hints mean nothing on a phone. */}
        <p className="text-center text-xs text-muted-foreground [@media(hover:none)]:hidden">
          {t("spaceHint")} · {t("zenHint")}
        </p>
      </div>

      {zen ? (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-6 bg-background px-6"
          role="region"
          aria-label={t("zen")}
        >
          <button
            type="button"
            onClick={() => setZen(false)}
            className="absolute right-4 top-4 inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm text-muted-foreground hover:bg-muted"
          >
            <Minimize2 className="h-4 w-4" />
            {t("zenExit")}
          </button>
          <div className="w-full max-w-[440px]">{face(true)}</div>
          {workingOn ? <p className="text-center text-base text-foreground">{workingOn}</p> : null}
          {current ? runningControls : <StartButton onClick={() => start(mode)} disabled={act.isPending} label={t("start")} />}
        </div>
      ) : null}

      <SessionResultDialog session={gaveUp} onClose={() => setGaveUp(null)} />
      <GiveUpDialog
        open={confirmStop}
        ruin={Boolean(cityFocus && current && current.elapsed_seconds >= 60)}
        onConfirm={confirmGiveUp}
        onClose={() => setConfirmStop(false)}
      />
      <PomodoroSettingsDialog
        open={settingsOpen}
        settings={settings}
        cityDurations={city ? CITY_DURATIONS : undefined}
        onSave={saveSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </section>
  );
}

function StartButton({ onClick, disabled, label }: { onClick: () => void; disabled: boolean; label: string }) {
  return (
    <div className="flex justify-center pt-1">
      <Button size="lg" className="min-w-44" onClick={onClick} disabled={disabled}>
        <Play className="mr-2 h-5 w-5" />
        {label}
      </Button>
    </div>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick?: () => void; children: ReactNode }) {
  return (
    <Button size="sm" variant="ghost" className="h-9 w-9 p-0" aria-label={label} title={label} onClick={onClick}>
      {children}
    </Button>
  );
}

/** Background sound: off, rain, deep or white noise, and its volume. Plays during focus. */
function AmbientButton() {
  const t = useTranslations("focus.pomodoro");
  const [settings, save] = usePomodoroSettings();
  const on = settings.ambient !== "off";
  return (
    <Popover
      align="end"
      className="w-60 p-3"
      trigger={
        <Button size="sm" variant="ghost" className={cn("h-9 w-9 p-0", on && "text-primary")} aria-label={t("ambient")} title={t("ambient")}>
          {on ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </Button>
      }
    >
      <div className="space-y-3">
        <p className="text-sm font-medium text-foreground">{t("ambient")}</p>
        <div role="radiogroup" aria-label={t("ambient")} className="grid grid-cols-2 gap-1.5">
          {AMBIENT_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={settings.ambient === k}
              onClick={() => {
                unlockAudio();
                save({ ...settings, ambient: k });
              }}
              className={cn(
                "rounded-lg border px-2 py-1.5 text-xs",
                settings.ambient === k ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {t(`ambientKinds.${k}`)}
            </button>
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.ambientVolume}
          disabled={!on}
          aria-label={t("ambient")}
          onChange={(e) => save({ ...settings, ambientVolume: Number(e.target.value) })}
          className="w-full accent-[hsl(var(--primary))]"
        />
        <p className="text-xs text-muted-foreground">{t("ambientHint")}</p>
      </div>
    </Popover>
  );
}
