import { describe, expect, it } from "vitest";

import { quickParse } from "./quick-parse";

const cats = [
  { id: "an", name: "Ăn uống", type: "expense" as const },
  { id: "cafe", name: "Cà phê", type: "expense" as const },
  { id: "luong", name: "Lương", type: "income" as const },
];

describe("quickParse", () => {
  it("reads amount, day word and category", () => {
    expect(quickParse("cà phê 45k hôm qua", "2026-12-03", cats)).toEqual({
      type: "expense",
      amount: 45_000,
      description: "cà phê",
      date: "2026-12-02",
      categoryId: "cafe",
    });
  });
  it("treats a leading + or an income word as income", () => {
    expect(quickParse("+thưởng 2tr", "2026-12-03", cats)).toMatchObject({ type: "income", amount: 2_000_000, description: "thưởng" });
    expect(quickParse("lương 32tr hôm nay", "2026-12-03", cats)).toMatchObject({ type: "income", categoryId: "luong", date: "2026-12-03" });
  });
  it("keeps text it cannot read as the description", () => {
    expect(quickParse("đổ xăng", "2026-12-03", cats)).toEqual({
      type: "expense",
      amount: null,
      description: "đổ xăng",
      date: "2026-12-03",
      categoryId: null,
    });
  });
});
