import { describe, expect, it } from "vitest";

import enPlanner from "@/locales/en/planner.json";
import viPlanner from "@/locales/vi/planner.json";

import { CHECKLIST_KINDS, checklistTasks, prepDueDate, splitSteps } from "./checklists";

describe("checklists", () => {
  it("has steps in both languages for every kind it offers", () => {
    for (const kind of CHECKLIST_KINDS) {
      const vi = splitSteps((viPlanner.checklist.steps as Record<string, string>)[kind] ?? "");
      const en = splitSteps((enPlanner.checklist.steps as Record<string, string>)[kind] ?? "");
      expect(vi?.length, `vi ${kind}`).toBeGreaterThan(1);
      expect(en?.length, `en ${kind}`).toBe(vi.length);
    }
  });
  it("is due three days ahead, never in the past", () => {
    expect(prepDueDate("2026-12-23", "2026-12-03")).toBe("2026-12-20");
    expect(prepDueDate("2026-12-04", "2026-12-03")).toBe("2026-12-03");
    expect(prepDueDate(undefined, "2026-12-03")).toBe("");
  });
  it("makes one linked parent task and a subtask per non-empty step", () => {
    const r = checklistTasks("Chuẩn bị: Giỗ ông", ["Mua hoa quả", " ", "Đặt cỗ"], "d1", "2026-12-20");
    expect(r.parent).toEqual({ title: "Chuẩn bị: Giỗ ông", date_id: "d1", due_date: "2026-12-20", remind_days_before: [0] });
    expect(r.steps.map((s) => s.title)).toEqual(["Mua hoa quả", "Đặt cỗ"]);
  });
});
