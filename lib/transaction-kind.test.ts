import { describe, expect, it } from "vitest";
import { toKind } from "@/services/transaction-service";
import type { TransactionKind } from "@/services/transaction-service";
import { amountSign, groupByDay, isInflow, isTransferKind } from "./transaction-kind";

describe("transaction kinds", () => {
  it("maps numeric kinds including transfers", () => {
    expect([1, 2, 3, 4].map(toKind)).toEqual(["expense", "income", "transfer_out", "transfer_in"]);
    expect(toKind(99)).toBe("expense");
  });
  it("derives direction and sign", () => {
    expect(isInflow("income")).toBe(true);
    expect(isInflow("transfer_in")).toBe(true);
    expect(isInflow("transfer_out")).toBe(false);
    expect(amountSign("transfer_out")).toBe("−");
    expect(isTransferKind("expense")).toBe(false);
  });
});

describe("groupByDay", () => {
  it("keeps order and nets each day", () => {
    const g = groupByDay([
      { date: "2026-12-03T08:00:00Z", type: "expense", amount: 45 },
      { date: "2026-12-03", type: "income", amount: 100 },
      { date: "2026-12-02", type: "transfer_out", amount: 20 },
    ] as const satisfies { date: string; type: TransactionKind; amount: number }[]);
    expect(g.map((d) => [d.date, d.rows.length, d.net])).toEqual([
      ["2026-12-03", 2, 55],
      ["2026-12-02", 1, -20],
    ]);
  });
});
