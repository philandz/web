import { describe, expect, it } from "vitest";

import type { LiveSession } from "@/services/focus-service";

import {
  DEFAULT_SETTINGS,
  elapsedAt,
  focusDone,
  formatClock,
  formatMinutes,
  mondayOf,
  nextKind,
  parseSettings,
  progressAt,
  remainingAt,
  resumesIn,
  snapMinutes,
} from "./timer";

const session = (over: Partial<LiveSession> = {}): LiveSession => ({
  id: "s",
  org_id: "o",
  user_id: "u",
  kind: "focus",
  planned_minutes: 25,
  started_at: 1_000,
  paused_at: 0,
  paused_seconds: 0,
  ended_at: 0,
  status: "running",
  task_id: "",
  label: "",
  note: "",
  elapsed_seconds: 600,
  remaining_seconds: 900,
  server_now: 1_600,
  fetched_at: 10_000_000,
  ...over,
});

describe("pomodoro timer", () => {
  it("runs from the server's numbers, not the phone clock", () => {
    const s = session();
    expect(remainingAt(s, 10_000_000)).toBe(900);
    expect(remainingAt(s, 10_060_000)).toBe(840);
    expect(remainingAt(s, 99_999_999)).toBe(0);
    expect(elapsedAt(s, 9_000_000)).toBe(600); // a clock going backwards adds nothing
    expect(progressAt(s, 10_000_000)).toBeCloseTo(0.4);
    const paused = session({ status: "paused" });
    expect(remainingAt(paused, 20_000_000)).toBe(900);
  });

  it("formats clocks and durations", () => {
    expect(formatClock(1500)).toBe("25:00");
    expect(formatClock(59.2)).toBe("01:00");
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(3_725)).toBe("1:02:05");
    expect(formatMinutes(45)).toBe("45 m");
    expect(formatMinutes(120)).toBe("2 h");
    expect(formatMinutes(85, "giờ", "phút")).toBe("1 giờ 25 phút");
  });

  it("chains focus and breaks", () => {
    expect(nextKind("focus", 1, DEFAULT_SETTINGS)).toBe("short_break");
    expect(nextKind("focus", 4, DEFAULT_SETTINGS)).toBe("long_break");
    expect(nextKind("long_break", 4, DEFAULT_SETTINGS)).toBe("focus");
    expect(focusDone([session({ status: "done" }), session({ status: "cancelled" }), session({ kind: "short_break", status: "done" })])).toBe(1);
  });

  it("reads stored settings defensively", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("{oops")).toEqual(DEFAULT_SETTINGS);
    const s = parseSettings(JSON.stringify({ focus: 500, shortBreak: 0, longEvery: 3, sound: false }));
    expect(s).toMatchObject({ focus: 180, shortBreak: 1, longEvery: 3, sound: false });
  });
});

describe("pause limit, city durations, week", () => {
  it("counts down to a limited pause's automatic resume", () => {
    const s = { status: "paused", pause_resumes_at: 1_300, server_now: 1_100, fetched_at: 50_000 } as LiveSession;
    expect(resumesIn(s, 50_000)).toBe(200);
    expect(resumesIn(s, 50_000 + 60_000)).toBe(140);
    expect(resumesIn(s, 50_000 + 999_000)).toBe(0);
    expect(resumesIn({ ...s, pause_resumes_at: 0 }, 50_000)).toBeNull();
    expect(resumesIn({ ...s, status: "running" }, 50_000)).toBeNull();
  });

  it("snaps a focus length to the nearest city duration", () => {
    const d = [10, 25, 45, 60, 90, 120];
    expect(snapMinutes(25, d)).toBe(25);
    expect(snapMinutes(50, d)).toBe(45);
    expect(snapMinutes(15, d)).toBe(10);
    expect(snapMinutes(180, d)).toBe(120);
  });

  it("finds the Monday of a week", () => {
    expect(mondayOf("2026-12-03")).toBe("2026-11-30"); // Thursday
    expect(mondayOf("2026-11-30")).toBe("2026-11-30");
    expect(mondayOf("2026-12-06")).toBe("2026-11-30"); // Sunday
  });

  it("reads the background sound settings", () => {
    expect(parseSettings(JSON.stringify({ ambient: "rain", ambientVolume: 0.7 }))).toMatchObject({ ambient: "rain", ambientVolume: 0.7 });
    expect(parseSettings(JSON.stringify({ ambient: "jazz", ambientVolume: 3 }))).toMatchObject({ ambient: "off", ambientVolume: 0.4 });
  });
});
