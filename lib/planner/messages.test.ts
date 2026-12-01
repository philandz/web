import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import enNotification from "@/locales/en/notification.json";
import enPlanner from "@/locales/en/planner.json";
import viNotification from "@/locales/vi/notification.json";
import viPlanner from "@/locales/vi/planner.json";

describe("planner messages", () => {
  it("formats the reminder notification in both languages", () => {
    const vi = createTranslator({ locale: "vi", messages: { notification: viNotification }, namespace: "notification" });
    const en = createTranslator({ locale: "en", messages: { notification: enNotification }, namespace: "notification" });
    const v = (days: number) => ({ days, title: "Giỗ ông", date: "2027-01-15" });
    expect(vi("types.planner_date_upcoming.title", v(0))).toBe("Hôm nay: Giỗ ông");
    expect(vi("types.planner_date_upcoming.title", v(1))).toBe("Ngày mai: Giỗ ông");
    expect(vi("types.planner_date_upcoming.title", v(7))).toBe("Còn 7 ngày: Giỗ ông");
    expect(en("types.planner_date_upcoming.title", v(3))).toBe("In 3 days: Giỗ ông");
  });

  it("has the same keys in vi and en", () => {
    const keys = (o: object, p = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    expect(keys(viPlanner).sort()).toEqual(keys(enPlanner).sort());
  });
});
