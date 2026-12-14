import { describe, expect, it } from "vitest";

import { daysUntil, monthlyEquivalent, parseRule, ruleLabelParts } from "./recurrence";

describe("parseRule", () => {
  it("reads the supported subset", () => {
    expect(parseRule("FREQ=MONTHLY")).toEqual({ freq: "MONTHLY", interval: 1 });
    expect(parseRule("FREQ=WEEKLY;INTERVAL=2")).toEqual({ freq: "WEEKLY", interval: 2 });
  });
  it("rejects anything else", () => {
    expect(parseRule("FREQ=HOURLY")).toBeNull();
    expect(parseRule("FREQ=DAILY;INTERVAL=0")).toBeNull();
    expect(parseRule("")).toBeNull();
    expect(parseRule(undefined)).toBeNull();
  });
});

describe("monthlyEquivalent", () => {
  it("converts each frequency to an average month", () => {
    expect(monthlyEquivalent(260_000, parseRule("FREQ=MONTHLY")!)).toBe(260_000);
    expect(monthlyEquivalent(1_200_000, parseRule("FREQ=YEARLY")!)).toBe(100_000);
    expect(monthlyEquivalent(600_000, parseRule("FREQ=MONTHLY;INTERVAL=3")!)).toBe(200_000);
    expect(monthlyEquivalent(100_000, parseRule("FREQ=WEEKLY")!)).toBe(434_833);
  });
});

describe("daysUntil", () => {
  it("counts calendar days across months and years", () => {
    expect(daysUntil("2026-12-03", "2026-12-01")).toBe(2);
    expect(daysUntil("2027-01-01", "2026-12-31")).toBe(1);
    expect(daysUntil("2026-11-29", "2026-12-01")).toBe(-2);
  });
});

describe("ruleLabelParts", () => {
  it("takes the day, month and weekday from the anchor", () => {
    expect(ruleLabelParts(parseRule("FREQ=MONTHLY")!, "2026-01-31")).toMatchObject({ key: "monthly", day: 31 });
    // 2026-12-01 is a Tuesday (2)
    expect(ruleLabelParts(parseRule("FREQ=WEEKLY;INTERVAL=2")!, "2026-12-01")).toMatchObject({ key: "weekly", interval: 2, weekday: 2 });
    expect(ruleLabelParts(parseRule("FREQ=YEARLY")!, "2024-02-29")).toMatchObject({ key: "yearly", day: 29, month: 2 });
  });
});
