import { describe, expect, it } from "vitest";

import type { Task } from "@/services/planner-service";

import { dueInfo, emptyTaskForm, groupByDue, inputOf, moveInOrder, repeatPreset, taskForm, toTaskInput } from "./tasks";

describe("task form", () => {
  it("builds input and checks like the service", () => {
    const f = emptyTaskForm({ title: " Đóng tiền nhà ", dueDate: "2026-12-05", repeatFreq: "FREQ=MONTHLY", repeatInterval: 1, reminders: [0, 1] });
    expect(toTaskInput(f)).toEqual({
      input: expect.objectContaining({ title: "Đóng tiền nhà", repeat: "FREQ=MONTHLY", remind_days_before: [1, 0], due_date: "2026-12-05" }),
    });
    expect(toTaskInput(emptyTaskForm({ title: "x", repeatFreq: "FREQ=DAILY" }))).toEqual({ error: "needsDue" });
    expect(toTaskInput(emptyTaskForm({ title: "x", estimateMinutes: "abc" }))).toEqual({ error: "estimate" });
    expect(toTaskInput(emptyTaskForm())).toEqual({ error: "title" });
    const every2 = toTaskInput(emptyTaskForm({ title: "x", dueDate: "2026-12-05", repeatFreq: "FREQ=WEEKLY", repeatInterval: 2 }));
    expect("input" in every2 && every2.input.repeat).toBe("FREQ=WEEKLY;INTERVAL=2");
  });

  it("subtasks never repeat", () => {
    const r = toTaskInput(emptyTaskForm({ title: "x", parentId: "p", dueDate: "2026-12-05", repeatFreq: "FREQ=DAILY" }));
    expect("input" in r && r.input.repeat).toBe("");
  });

  it("round-trips a saved task", () => {
    const t = { title: "A", note: "", project_id: "p", parent_id: "", priority: 2, due_date: "2026-12-05", due_time: "09:00",
      repeat: "FREQ=WEEKLY;INTERVAL=1", estimate_minutes: 30, date_id: "", budget_id: "", assignee_user_id: "", remind_days_before: [1] } as unknown as Task;
    const back = toTaskInput(taskForm(t));
    expect("input" in back && back.input).toMatchObject({ repeat: "FREQ=WEEKLY", estimate_minutes: 30, project_id: "p" });
    expect(inputOf(t, { due_date: "2026-12-06" }).due_date).toBe("2026-12-06");
    expect(repeatPreset("FREQ=DAILY;INTERVAL=3")).toBe("FREQ=DAILY;INTERVAL=3");
  });
});

describe("helpers", () => {
  it("dueInfo", () => {
    expect(dueInfo("2026-12-01", "2026-12-02")).toEqual({ days: -1, tone: "overdue" });
    expect(dueInfo("2026-12-02", "2026-12-02")?.tone).toBe("today");
    expect(dueInfo("2026-12-09", "2026-12-02")?.tone).toBe("soon");
    expect(dueInfo("2026-12-20", "2026-12-02")?.tone).toBe("later");
    expect(dueInfo("", "2026-12-02")).toBeNull();
  });

  it("groups and moves", () => {
    const t = (id: string, due: string) => ({ id, due_date: due }) as Task;
    expect(groupByDue([t("a", "2026-12-03"), t("b", "2026-12-03"), t("c", "2026-12-04")]).map(([d, l]) => [d, l.length])).toEqual([
      ["2026-12-03", 2],
      ["2026-12-04", 1],
    ]);
    expect(moveInOrder(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
    expect(moveInOrder(["a", "b", "c"], "c", 1)).toEqual(["a", "b", "c"]);
  });
});
