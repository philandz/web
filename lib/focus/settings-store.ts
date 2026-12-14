"use client";

import { useCallback, useEffect, useState } from "react";

import { parseSettings, type PomodoroSettings } from "@/lib/focus/timer";

const KEY = "philandz.pomodoro.v1";
/** Fired when settings change, so every component reading them stays in step. */
const EVENT = "philandz:pomodoro-settings";

function read(): PomodoroSettings {
  try {
    return parseSettings(window.localStorage.getItem(KEY));
  } catch {
    return parseSettings(null); // Storage blocked: defaults.
  }
}

/** Pomodoro settings of this browser (a per-viewer convenience: the server keeps only sessions). */
export function usePomodoroSettings(): [PomodoroSettings, (s: PomodoroSettings) => void] {
  const [settings, setSettings] = useState<PomodoroSettings>(() => parseSettings(null));
  useEffect(() => {
    setSettings(read());
    const sync = (e: Event) =>
      setSettings(e instanceof CustomEvent && e.detail ? (e.detail as PomodoroSettings) : read());
    const onStorage = (e: StorageEvent) => e.key === KEY && setSettings(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  const save = useCallback((s: PomodoroSettings) => {
    setSettings(s);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      // Kept for this visit only.
    }
    window.dispatchEvent(new CustomEvent(EVENT, { detail: s }));
  }, []);
  return [settings, save];
}
