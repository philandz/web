import { describe, expect, it } from "vitest";

import { normalizeHabit } from "@/services/focus-service";

import { completionRate, dayMet, heatmap, isRestDay, level, periodProgress, stepValue } from "./habits";

const water = normalizeHabit({ id: "w", kind: "count", period: "day", target: 8, today_value: 5, period_value: 5 });
const read = normalizeHabit({ id: "r", kind: "check", rest_weekdays: [0] });

describe("habits", () => {
  it("measures goals", () => {
    expect(periodProgress(water)).toBeCloseTo(5 / 8);
    expect(dayMet(water, 8)).toBe(true);
    expect(dayMet(water, 7)).toBe(false);
    expect(level(water, 0)).toBe(0);
    expect(level(water, 2)).toBe(1);
    expect(level(water, 8)).toBe(4);
    expect(level(read, 1)).toBe(4);
    expect(stepValue(water, 1)).toBe(6);
    expect(stepValue({ ...water, today_value: 0 }, -1)).toBe(0);
    expect(stepValue(read, 1)).toBe(1);
    expect(stepValue({ ...read, today_value: 1 }, 1)).toBe(0);
    expect(stepValue(normalizeHabit({ kind: "duration", target: 30, today_value: 10 }), 1)).toBe(15);
    expect(isRestDay(read, "2026-11-29")).toBe(true); // Sunday
  });

  it("lays out the heatmap by weeks, Monday first", () => {
    // Wed 2/12/2026 back to Mon 23/11.
    const weeks = heatmap(read, [{ date: "2026-11-25", value: 1, note: "" }], "2026-11-23", "2026-12-02");
    expect(weeks).toHaveLength(2);
    expect(weeks[0][0].date).toBe("2026-11-23");
    expect(weeks[0][2]).toMatchObject({ date: "2026-11-25", level: 4, blank: false });
    expect(weeks[0][6].rest).toBe(true);
    expect(weeks[1][3]).toMatchObject({ date: "2026-12-03", blank: true });
    // A window starting mid-week pads the first column.
    expect(heatmap(read, [], "2026-11-25", "2026-11-26")[0][0].blank).toBe(true);
  });

  it("counts completion over active days only", () => {
    const c = [
      { date: "2026-11-23", value: 1, note: "" },
      { date: "2026-11-24", value: 1, note: "" },
    ];
    // Mon-Sun with Sunday off: 2 of 6.
    expect(completionRate(read, c, "2026-11-23", "2026-11-29")).toBeCloseTo(2 / 6);
  });
});
