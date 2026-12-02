import { describe, expect, it } from "vitest";

import { change, inPeriod, periodOf, previous } from "./period";

describe("periods", () => {
  it("weeks start on Monday", () => {
    expect(periodOf("week", "2026-12-02")).toEqual({ kind: "week", from: "2026-11-30", to: "2026-12-06" });
    expect(periodOf("week", "2026-12-06")).toEqual({ kind: "week", from: "2026-11-30", to: "2026-12-06" });
    expect(periodOf("week", "2026-12-02", -1).from).toBe("2026-11-23");
  });

  it("months", () => {
    expect(periodOf("month", "2026-12-02")).toEqual({ kind: "month", from: "2026-12-01", to: "2026-12-31" });
    expect(periodOf("month", "2026-03-31", -1)).toEqual({ kind: "month", from: "2026-02-01", to: "2026-02-28" });
    expect(previous(periodOf("month", "2026-01-15"))).toEqual({ kind: "month", from: "2025-12-01", to: "2025-12-31" });
  });

  it("change and membership", () => {
    expect(change(120, 100)).toBe(20);
    expect(change(5, 0)).toBeNull();
    const p = periodOf("week", "2026-12-02");
    // 2026-11-29 23:30 UTC = 30/11 06:30 in Vietnam
    expect(inPeriod(Date.UTC(2026, 10, 29, 23, 30) / 1000, p)).toBe(true);
    expect(inPeriod(Date.UTC(2026, 10, 29, 10, 0) / 1000, p)).toBe(false);
  });
});
