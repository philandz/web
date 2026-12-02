import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import enCommon from "@/locales/en/common.json";
import enPlanner from "@/locales/en/planner.json";
import { todayYmd } from "@/lib/date/calendar";

import { QuickAddTask } from "./quick-add-task";
import { TaskDialog } from "./task-dialog";

const mutate = vi.fn();
vi.mock("@/modules/planner/hooks", () => ({
  useSaveTaskMutation: () => ({ mutate, isPending: false }),
  useCompleteTaskMutation: () => ({ mutate: vi.fn() }),
  useProjectsQuery: () => ({ data: [{ id: "p1", name: "Sửa nhà", color: "" }] }),
  useTasksQuery: () => ({ data: [] }),
}));
vi.mock("@/components/notes/related-notes", () => ({ RelatedNotes: () => null }));
vi.mock("@/components/state/toast-provider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

const wrap = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="en" messages={{ planner: enPlanner, common: enCommon }} timeZone="UTC">
      {ui}
    </NextIntlClientProvider>,
  );

beforeEach(() => mutate.mockReset());
afterEach(cleanup);

describe("QuickAddTask", () => {
  it("adds for today in the Today view, and without a date when asked", () => {
    wrap(<QuickAddTask orgId="o1" defaults={{ dueDate: todayYmd() }} />);
    const box = screen.getByLabelText("Add a task… (Enter to save)");
    fireEvent.change(box, { target: { value: "Đóng tiền điện" } });
    fireEvent.submit(box.closest("form")!);
    expect(mutate.mock.calls[0][0].input).toMatchObject({ title: "Đóng tiền điện", due_date: todayYmd() });

    fireEvent.click(screen.getByText("No date"));
    fireEvent.change(box, { target: { value: "Gọi thợ" } });
    fireEvent.submit(box.closest("form")!);
    expect(mutate.mock.calls[1][0].input.due_date).toBe("");
  });
});

describe("TaskDialog", () => {
  it("saves a repeating task in a project", () => {
    wrap(<TaskDialog open orgId="o1" defaults={{ dueDate: "2026-12-05" }} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Task"), { target: { value: "Đóng học phí" } });
    fireEvent.change(screen.getByLabelText("Project"), { target: { value: "p1" } });
    fireEvent.change(screen.getByLabelText("Repeat"), { target: { value: "FREQ=MONTHLY" } });
    fireEvent.click(screen.getByText("1 day before"));
    fireEvent.click(screen.getByText("Save"));
    expect(mutate.mock.calls[0][0].input).toMatchObject({
      title: "Đóng học phí",
      project_id: "p1",
      due_date: "2026-12-05",
      repeat: "FREQ=MONTHLY",
      remind_days_before: [1],
    });
  });

  it("asks for a due date before a repeat", () => {
    wrap(<TaskDialog open orgId="o1" onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Task"), { target: { value: "x" } });
    fireEvent.click(screen.getByText("Save"));
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Time, repeat and reminders need a due date.")).toBeNull();
  });
});
