import { describe, expect, it } from "vitest";

import { formatLunar, leapMonth, lunarCellLabel, lunarMonthDays, lunarRange, toLunar, toSolar } from "./index";

describe("lunar table", () => {
  it("covers 1900-2199", () => {
    const [first, last] = lunarRange();
    expect(first).toBe("1900-01-31");
    expect(last.startsWith("2199-12")).toBe(true);
  });

  it("knows Tết, including the years Vietnam differs from China", () => {
    for (const [year, tet] of [[1985, "1985-01-21"], [2007, "2007-02-17"], [2024, "2024-02-10"], [2026, "2026-02-17"]] as const) {
      expect(toSolar({ year, month: 1, day: 1, isLeap: false })).toBe(tet);
      expect(toLunar(tet)).toEqual({ year, month: 1, day: 1, isLeap: false });
    }
    // Reviewed dispute: Tết 1925 is 24/01 (tools/lunar/README.md).
    expect(toSolar({ year: 1925, month: 1, day: 1, isLeap: false })).toBe("1925-01-24");
  });

  it("handles leap months and month lengths", () => {
    expect(leapMonth(2020)).toBe(4);
    expect(leapMonth(2025)).toBe(6);
    expect(leapMonth(2026)).toBe(0);
    expect(toLunar("2020-06-01")).toEqual({ year: 2020, month: 4, day: 10, isLeap: true });
    expect(lunarMonthDays(2020, 1)).toBe(29);
    expect(toSolar({ year: 2020, month: 1, day: 30, isLeap: false })).toBeNull();
    expect(toSolar({ year: 2026, month: 6, day: 1, isLeap: true })).toBeNull();
  });

  it("round-trips every day of a year", () => {
    let d = Date.UTC(2026, 0, 1);
    for (let i = 0; i < 365; i++, d += 86_400_000) {
      const ymd = new Date(d).toISOString().slice(0, 10);
      expect(toSolar(toLunar(ymd)!)).toBe(ymd);
    }
  });

  it("formats", () => {
    expect(formatLunar({ year: 2020, month: 4, day: 10, isLeap: true }, { leapLabel: "nhuận" })).toBe("10/4 nhuận");
    expect(formatLunar({ year: 2020, month: 4, day: 10, isLeap: false }, { year: true })).toBe("10/4/2020");
    expect(lunarCellLabel("2026-02-17")).toBe("1/1");
    expect(lunarCellLabel("2026-02-18")).toBe("2");
    expect(toLunar("1800-01-01")).toBeNull();
  });
});
