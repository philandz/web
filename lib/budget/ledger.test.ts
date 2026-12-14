import { describe, expect, it } from "vitest";

import { cumulativeSpend, paceGap, periodLength } from "./ledger";

describe("ledger helpers", () => {
  it("measures a period with both ends", () => {
    expect(periodLength("2026-11-25", "2026-12-24")).toBe(30);
  });
  it("carries the running total across empty days", () => {
    const pts = cumulativeSpend(
      [
        { date: "2026-11-25", income: 0, expense: 100 },
        { date: "2026-11-27", income: 0, expense: 50 },
      ],
      "2026-11-25",
      "2026-11-28",
    );
    expect(pts).toEqual([
      { x: 0, total: 100 },
      { x: 1, total: 100 },
      { x: 2, total: 150 },
      { x: 3, total: 150 },
    ]);
  });
  it("compares spend with an even pace", () => {
    // Canvas sample: 7,48M spent of 18M after 30% of the period.
    expect(paceGap(7_480_000, 18_000_000, 30)).toBe(2_080_000);
    expect(paceGap(1_000, 18_000, 30) < 0).toBe(true);
  });
});
