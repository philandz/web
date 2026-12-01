import { describe, expect, it } from "vitest";

import type { Transaction } from "@/services/transaction-service";

import { greetingKey, mergeUpcoming, upcomingFromDates, upcomingFromDebts, upcomingFromRecurring } from "./upcoming";

const tx = (id: string, next: string | undefined, description = id): Transaction => ({
  id, budgetId: "b", type: "expense", amount: 100, description, date: "2026-01-01", tags: [],
  isRecurring: true, recurrenceRule: "FREQ=MONTHLY", nextOccurrence: next, hasAttachment: false, createdAt: 0,
});

describe("upcomingFromRecurring", () => {
  it("keeps the next 14 days and overdue items, sorted by date", () => {
    const out = upcomingFromRecurring(
      [tx("far", "2026-12-20"), tx("soon", "2026-12-03"), tx("late", "2026-11-28"), tx("none", undefined), tx("edge", "2026-12-15")],
      "2026-12-01",
    );
    expect(out.map((i) => i.id)).toEqual(["late", "soon", "edge"]);
    expect(out[0].daysAway).toBe(-3);
  });
});

describe("greetingKey", () => {
  it("buckets hours", () => {
    expect(greetingKey(7)).toBe("morning");
    expect(greetingKey(13)).toBe("afternoon");
    expect(greetingKey(22)).toBe("evening");
    expect(greetingKey(2)).toBe("evening");
  });
});

describe("upcomingFromDebts + mergeUpcoming", () => {
  const debt = (id: string, status: "active" | "settled", due?: string) =>
    ({ id, budgetId: "d", name: id, currency: "VND", status, nextDue: due ? { dueDate: due, totalMinor: 5_000_000 } : null }) as never;

  it("takes active accounts due within the horizon and merges by date", () => {
    const debts = upcomingFromDebts([debt("loan", "active", "2026-12-05"), debt("old", "settled", "2026-12-02"), debt("far", "active", "2027-01-30"), debt("none", "active")], "2026-12-01");
    expect(debts.map((d) => d.id)).toEqual(["debt-loan"]);
    const merged = mergeUpcoming(upcomingFromRecurring([tx("rent", "2026-12-03")], "2026-12-01"), debts);
    expect(merged.map((d) => d.id)).toEqual(["rent", "debt-loan"]);
    expect(merged[1]).toMatchObject({ kind: "debt", amount: 5_000_000, currency: "VND" });
  });
});

describe("upcomingFromDates", () => {
  it("merges important dates by countdown", () => {
    const dates = upcomingFromDates([
      { date_id: "g", title: "Giỗ ông", kind: "death_anniversary", calendar: "lunar", date: "2026-12-02", years: 0, days_until: 1, in_leap_month: false },
    ]);
    const merged = mergeUpcoming(upcomingFromRecurring([tx("rent", "2026-12-03")], "2026-12-01"), dates);
    expect(merged.map((i) => i.kind)).toEqual(["date", "recurring"]);
    expect(merged[0]).toMatchObject({ dateId: "g", dateKind: "death_anniversary" });
  });
});
