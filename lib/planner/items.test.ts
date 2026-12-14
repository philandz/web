import { describe, expect, it } from "vitest";

import { totals, warrantyState } from "./items";

describe("inventory helpers", () => {
  it("tells where a warranty stands", () => {
    expect(warrantyState("", "2026-12-02")).toEqual({ state: "none" });
    expect(warrantyState("2028-12-02", "2026-12-02")).toEqual({ state: "active", days: 731 });
    expect(warrantyState("2026-12-20", "2026-12-02")).toEqual({ state: "soon", days: 18 });
    expect(warrantyState("2026-12-02", "2026-12-02")).toEqual({ state: "soon", days: 0 });
    expect(warrantyState("2026-11-30", "2026-12-02")).toEqual({ state: "expired", days: 2 });
  });

  it("sums values per currency", () => {
    expect(
      totals([
        { price: 10, currency: "USD" },
        { price: 5_000_000, currency: "VND" },
        { price: 0, currency: "EUR" },
        { price: 1_000_000, currency: "VND" },
      ]),
    ).toEqual([
      ["VND", 6_000_000],
      ["USD", 10],
    ]);
  });
});
