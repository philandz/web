/** Pomodoro helpers (Life OS M6). Pure: the page and the mini player share them. */

import type { FocusSession, LiveSession, SessionKind } from "@/services/focus-service";

export interface PomodoroSettings {
  focus: number;
  shortBreak: number;
  longBreak: number;
  /** A long break after this many focus sessions. */
  longEvery: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  sound: boolean;
  /** Background sound while a focus session runs. */
  ambient: AmbientKind;
  /** 0..1 */
  ambientVolume: number;
}

export type AmbientKind = "off" | "rain" | "brown" | "white";
export const AMBIENT_KINDS: AmbientKind[] = ["off", "rain", "brown", "white"];

export const PRESETS = {
  classic: { focus: 25, shortBreak: 5, longBreak: 15 },
  deep: { focus: 50, shortBreak: 10, longBreak: 20 },
  short: { focus: 15, shortBreak: 3, longBreak: 10 },
} as const;
export type PresetKey = keyof typeof PRESETS;

export const DEFAULT_SETTINGS: PomodoroSettings = {
  ...PRESETS.classic,
  longEvery: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  sound: true,
  ambient: "off",
  ambientVolume: 0.4,
};

const clampMinutes = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(180, Math.max(1, Math.round(v))) : fallback;

/** Settings read from storage, every field checked. */
export function parseSettings(raw: string | null): PomodoroSettings {
  try {
    const v = raw ? (JSON.parse(raw) as Partial<PomodoroSettings>) : {};
    return {
      focus: clampMinutes(v.focus, DEFAULT_SETTINGS.focus),
      shortBreak: clampMinutes(v.shortBreak, DEFAULT_SETTINGS.shortBreak),
      longBreak: clampMinutes(v.longBreak, DEFAULT_SETTINGS.longBreak),
      longEvery:
        typeof v.longEvery === "number" && v.longEvery >= 2 && v.longEvery <= 8 ? Math.round(v.longEvery) : 4,
      autoStartBreaks: v.autoStartBreaks === true,
      autoStartFocus: v.autoStartFocus === true,
      sound: v.sound !== false,
      ambient: AMBIENT_KINDS.includes(v.ambient as AmbientKind) ? (v.ambient as AmbientKind) : "off",
      ambientVolume:
        typeof v.ambientVolume === "number" && v.ambientVolume >= 0 && v.ambientVolume <= 1 ? v.ambientVolume : 0.4,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function minutesOf(kind: SessionKind, s: PomodoroSettings): number {
  return kind === "focus" ? s.focus : kind === "short_break" ? s.shortBreak : s.longBreak;
}

/** What comes after a session: a break after focus (long every `longEvery`), focus after a break. */
export function nextKind(finished: SessionKind, focusDoneToday: number, s: PomodoroSettings): SessionKind {
  if (finished !== "focus") return "focus";
  return focusDoneToday > 0 && focusDoneToday % s.longEvery === 0 ? "long_break" : "short_break";
}

/** Seconds counted at client time `nowMs`: the server's number plus what ran since it was read. */
export function elapsedAt(s: LiveSession, nowMs: number): number {
  const total = s.planned_minutes * 60;
  if (s.status !== "running") return Math.min(total, s.elapsed_seconds);
  return Math.min(total, s.elapsed_seconds + Math.max(0, (nowMs - s.fetched_at) / 1000));
}

export function remainingAt(s: LiveSession, nowMs: number): number {
  return Math.max(0, s.planned_minutes * 60 - elapsedAt(s, nowMs));
}

/** 0..1 of the planned time done. */
export function progressAt(s: LiveSession, nowMs: number): number {
  const total = s.planned_minutes * 60;
  return total > 0 ? Math.min(1, elapsedAt(s, nowMs) / total) : 0;
}

/** Seconds until a limited pause resumes by itself (null when the session isn't under one). */
export function resumesIn(s: LiveSession, nowMs: number): number | null {
  if (s.status !== "paused" || !s.pause_resumes_at) return null;
  const serverNow = s.server_now + (nowMs - s.fetched_at) / 1000;
  return Math.max(0, s.pause_resumes_at - serverNow);
}

/** The city duration closest to `minutes` (the city only offers a few lengths). */
export function snapMinutes(minutes: number, options: readonly number[]): number {
  return options.reduce((best, m) => (Math.abs(m - minutes) < Math.abs(best - minutes) ? m : best), options[0]);
}

/** Monday of the week of `ymd` (YYYY-MM-DD). */
export function mondayOf(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** "mm:ss", or "h:mm:ss" from an hour. Rounds up so 0:00 means done. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** "1 h 25 m" style, from minutes. */
export function formatMinutes(min: number, hourUnit = "h", minuteUnit = "m"): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} ${minuteUnit}`;
  return m ? `${h} ${hourUnit} ${m} ${minuteUnit}` : `${h} ${hourUnit}`;
}

/** Finished focus sessions in a list (for the "● ● ○ ○" cycle). */
export function focusDone(sessions: FocusSession[]): number {
  return sessions.filter((s) => s.kind === "focus" && s.status === "done").length;
}
