"use client";

import { useCallback, useEffect, useState } from "react";

import { parseSettings, type PomodoroSettings } from "@/lib/focus/timer";

const KEY = "philandz.pomodoro.v1";

/** Pomodoro settings of this browser (a per-viewer convenience: the server keeps only sessions). */
export function usePomodoroSettings(): [PomodoroSettings, (s: PomodoroSettings) => void] {
  const [settings, setSettings] = useState<PomodoroSettings>(() => parseSettings(null));
  useEffect(() => {
    try {
      setSettings(parseSettings(window.localStorage.getItem(KEY)));
    } catch {
      // Storage blocked: defaults.
    }
  }, []);
  const save = useCallback((s: PomodoroSettings) => {
    setSettings(s);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      // Kept for this visit only.
    }
  }, []);
  return [settings, save];
}
