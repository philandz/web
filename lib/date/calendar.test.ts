import { describe, expect, it } from "vitest";

import {
  addDays,
  addMonths,
  formatDmy,
  fromYmd,
  inBounds,
  monthGrid,
  parseTypedDate,
  weekdayLabels,
} from "./calendar";

const NOW = new Date(2026, 10, 20, 15, 0); // 20 Nov 2026

describe("ymd helpers", () => {
  it("rejects impossible dates", () => {
    expect(fromYmd("2026-02-30")).toBeNull();
    expect(fromYmd("2026-2-3")).toBeNull();
    expect(fromYmd("2028-02-29")).not.toBeNull();
  });

  it("moves across month and year edges", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-03-15", -3)).toBe("2025-12-15");
  });

  it("checks optional bounds", () => {
    expect(inBounds("2026-11-20", "2026-11-01", "2026-11-30")).toBe(true);
    expect(inBounds("2026-10-31", "2026-11-01", null)).toBe(false);
    expect(inBounds("2026-12-01", null, "2026-11-30")).toBe(false);
  });

  it("always shows day/month/year", () => {
    expect(formatDmy("2026-11-05")).toBe("05/11/2026");
    expect(formatDmy("nope")).toBe("");
  });
});

describe("monthGrid", () => {
  it("covers six Monday-first weeks", () => {
    const grid = monthGrid(2026, 10); // November 2026 starts on a Sunday
    expect(grid).toHaveLength(42);
    expect(grid[0].ymd).toBe("2026-10-26");
    expect(grid[6]).toMatchObject({ ymd: "2026-11-01", inMonth: true });
    expect(grid.filter((c) => c.inMonth)).toHaveLength(30);
  });

  it("names weekdays from Monday", () => {
    expect(weekdayLabels("en")[0]).toMatch(/^Mon/);
    expect(weekdayLabels("en")[6]).toMatch(/^Sun/);
  });
});

describe("parseTypedDate", () => {
  it.each([
    ["20/11/2026", "2026-11-20"],
    ["5/1/2027", "2027-01-05"],
    ["20-11-26", "2026-11-20"],
    ["20.11", "2026-11-20"],
    ["20/11", "2026-11-20"],
    ["20112026", "2026-11-20"],
    ["2011", "2026-11-20"],
    ["2026-11-20", "2026-11-20"],
    ["hôm nay", "2026-11-20"],
    ["Hôm qua", "2026-11-19"],
    ["today", "2026-11-20"],
    ["mai", "2026-11-21"],
  ])("reads %s", (input, expected) => {
    expect(parseTypedDate(input, NOW)).toBe(expected);
  });

  it.each(["", "31/02/2026", "13/13", "abc", "1/2/3/4"])("rejects %s", (input) => {
    expect(parseTypedDate(input, NOW)).toBeNull();
  });
});
