import { describe, expect, it } from "vitest";

import { applyResults, isRowValid, mapRow, parseRowAmount, rowKey, type QuickAddRow } from "./quick-add-drawer";

const row = (over: Partial<QuickAddRow>): QuickAddRow => ({
  id: "1",
  date: "2026-11-20",
  type: "expense",
  description: "Lunch",
  categoryId: "",
  amount: "",
  ...over,
});

describe("quick add amounts", () => {
  it("accepts the VND shorthand and thousand separators", () => {
    expect(parseRowAmount("50k")).toBe(50_000);
    expect(parseRowAmount("1tr5")).toBe(1_500_000);
    expect(parseRowAmount("55.000")).toBe(55_000);
  });

  it("takes plain numbers for other currencies", () => {
    expect(parseRowAmount("12.5", "USD")).toBe(12.5);
    expect(parseRowAmount("1,200", "USD")).toBe(1200);
    expect(parseRowAmount("abc", "USD")).toBeNull();
  });

  it("needs a description and a positive amount", () => {
    expect(isRowValid(row({ amount: "50k" }))).toBe(true);
    expect(isRowValid(row({ amount: "" }))).toBe(false);
    expect(isRowValid(row({ amount: "50k", description: "  " }))).toBe(false);
  });

  it("sends the parsed amount, not the typed text", () => {
    // "55.000" must not become 55.
    expect(mapRow(row({ amount: "55.000" })).amount).toBe(55_000);
    expect(mapRow(row({ amount: "30tr", type: "income" }))).toMatchObject({ amount: 30_000_000, kind: 2 });
  });
});

describe("retries and per-row results (QA 2026-12-04)", () => {
  it("sends the same key when the same row is saved again, a new one once it is edited", () => {
    const r = row({ id: "11111111-1111-4111-8111-111111111111", description: "Phở", amount: "45k" });
    expect(mapRow(r).client_key).toBe(mapRow({ ...r }).client_key);
    expect(rowKey(r)).toMatch(/^[0-9a-f-]{36}-[0-9a-f]{8}$/);
    expect(rowKey(r).length).toBeLessThanOrEqual(64);
    expect(rowKey({ ...r, amount: "46k" })).not.toBe(rowKey(r));
    expect(rowKey({ ...r, id: "22222222-2222-4222-8222-222222222222" })).not.toBe(rowKey(r));
  });

  it("drops saved rows and keeps refused ones with the reason", () => {
    const a = row({ id: "a", description: "Phở", amount: "45k" });
    const b = row({ id: "b", description: "x".repeat(600), amount: "80k" });
    const empty = row({ id: "c" });
    const out = applyResults([a, b, empty], [a, b], [
      { rowIndex: 0, success: true, error: "" },
      { rowIndex: 1, success: false, error: "description too long" },
    ]);
    expect(out).toMatchObject({ saved: 1, failed: 1 });
    expect(out.rows.map((x) => x.id)).toEqual(["b", "c"]);
    expect(out.rows[0].error).toBe("description too long");
  });

  it("counts a row the server did not answer for as not saved", () => {
    const a = row({ id: "a", description: "Phở", amount: "45k" });
    const out = applyResults([a], [a], []);
    expect(out).toMatchObject({ saved: 0, failed: 1 });
    expect(out.rows).toHaveLength(1);
  });
});
