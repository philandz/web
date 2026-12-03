import { describe, expect, it } from "vitest";

import { canChi, lunarDayVi, lunarMonthNameVi, nextNewMoon } from "./names";

describe("lunar names", () => {
  it("names the year", () => {
    expect(canChi(2026)).toBe("Bính Ngọ");
    expect(canChi(2027)).toBe("Đinh Mùi");
    expect(canChi(2024)).toBe("Giáp Thìn");
  });
  it("names months and days the Vietnamese way", () => {
    expect(lunarMonthNameVi({ month: 10, isLeap: false })).toBe("Mười");
    expect(lunarMonthNameVi({ month: 12, isLeap: false })).toBe("Chạp");
    expect(lunarMonthNameVi({ month: 6, isLeap: true })).toBe("Sáu nhuận");
    expect(lunarDayVi(1)).toBe("Mùng 1");
    expect(lunarDayVi(25)).toBe("25");
  });
  it("finds the next first of a lunar month", () => {
    // 2026-12-03 is 25/10; month 11 starts on 2026-12-09.
    expect(nextNewMoon("2026-12-03")).toMatchObject({ ymd: "2026-12-09", lunar: { month: 11, day: 1 } });
  });
});
