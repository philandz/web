import { describe, expect, it } from "vitest";

import type { ImportantDate } from "@/services/planner-service";

import { bucketOf, emptyForm, formFromDate, lunarDayInYear, nextLunarOccurrence, toInput } from "./dates";

describe("toInput", () => {
  it("builds a solar date", () => {
    const f = { ...emptyForm("birthday"), title: " Mẹ ", solarDate: "1965-03-08", reminders: [0, 7] };
    expect(toInput(f)).toEqual({
      input: expect.objectContaining({ title: "Mẹ", calendar: "solar", solar_date: "1965-03-08", repeat: "yearly", remind_days_before: [7, 0] }),
    });
  });

  it("starts giỗ on the lunar calendar and expiries as one-off", () => {
    expect(emptyForm("death_anniversary").calendar).toBe("lunar");
    expect(emptyForm("document_expiry").repeat).toBe("none");
  });

  it("checks lunar dates like the service", () => {
    const f = { ...emptyForm("death_anniversary"), title: "Giỗ ông", lunarDay: "30", lunarMonth: "1" };
    expect("input" in toInput(f)).toBe(true);
    expect(toInput({ ...f, lunarYear: "2020" })).toEqual({ error: "lunarNotExist" }); // 2020/1 has 29 days
    expect(toInput({ ...f, repeat: "none" })).toEqual({ error: "lunarYearNeeded" });
    expect(toInput({ ...f, lunarMonth: "13" })).toEqual({ error: "lunarDayMonth" });
    const leap = toInput({ ...f, lunarDay: "10", lunarMonth: "4", includeLeap: true });
    expect("input" in leap && leap.input.leap_policy).toBe("include_leap");
  });

  it("round-trips through formFromDate", () => {
    const d = {
      title: "Giỗ bà", kind: "death_anniversary", calendar: "lunar", solar_date: "", repeat: "yearly",
      lunar: { year: 0, month: 3, day: 10, is_leap: false }, leap_policy: "normal", note: "", contact_id: "",
      remind_days_before: [7], next: null,
    } as unknown as ImportantDate;
    const back = toInput(formFromDate(d));
    expect("input" in back && back.input.lunar).toEqual({ year: 0, month: 3, day: 10, is_leap: false });
  });
});

describe("lunar occurrences", () => {
  it("clamps day 30 and follows leap months", () => {
    expect(lunarDayInYear(2020, 1, 30, false)).toBe("2020-02-22");
    expect(lunarDayInYear(2020, 4, 10, true)).toBe("2020-06-01");
    expect(lunarDayInYear(2021, 4, 10, true)).toBe(lunarDayInYear(2021, 4, 10, false));
  });

  it("finds the next one", () => {
    expect(nextLunarOccurrence(1, 1, false, "2026-02-17")).toBe("2026-02-17");
    expect(nextLunarOccurrence(1, 1, false, "2026-02-18")).toBe("2027-02-06");
  });
});

describe("bucketOf", () => {
  it("splits by countdown", () => {
    expect(bucketOf({ next: { days_until: 3 } } as ImportantDate)).toBe("soon");
    expect(bucketOf({ next: { days_until: 90 } } as ImportantDate)).toBe("later");
    expect(bucketOf({ next: null } as ImportantDate)).toBe("past");
  });
});
