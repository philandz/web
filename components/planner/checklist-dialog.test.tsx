import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import viPlanner from "@/locales/vi/planner.json";

const mutate = vi.fn();
vi.mock("@/modules/planner/hooks", () => ({
  useCreateChecklistMutation: () => ({ mutate, isPending: false }),
}));
vi.mock("@/components/state/toast-provider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: ({ id, value }: { id: string; value: string }) => <input id={id} readOnly value={value} />,
}));

import { splitSteps } from "@/lib/planner/checklists";

import { ChecklistDialog } from "./checklist-dialog";

afterEach(() => {
  cleanup();
  mutate.mockReset();
});

const date = {
  id: "d1",
  title: "Giỗ ông",
  kind: "death_anniversary",
  next: { date: "2099-12-23", days_until: 10 },
} as never;

const wrap = () =>
  render(
    <NextIntlClientProvider locale="vi" messages={{ planner: viPlanner }} timeZone="UTC">
      <ChecklistDialog orgId="o" date={date} onClose={() => {}} />
    </NextIntlClientProvider>,
  );

describe("ChecklistDialog", () => {
  it("starts from the template for the date's kind, due three days ahead", () => {
    wrap();
    const steps = splitSteps(viPlanner.checklist.steps.death_anniversary);
    for (const s of steps) expect(screen.getByText(s)).toBeTruthy();
    expect((document.getElementById("checklist-due") as HTMLInputElement).value).toBe("2099-12-20");
    expect(screen.getByRole("button", { name: `Tạo ${steps.length} bước` })).toBeTruthy();
  });

  it("drops unticked steps, adds the family's own, and links the parent to the date", () => {
    wrap();
    const steps = splitSteps(viPlanner.checklist.steps.death_anniversary);
    fireEvent.click(screen.getByRole("checkbox", { name: steps[0] }));
    const input = screen.getAllByLabelText(viPlanner.checklist.addStep)[0];
    fireEvent.change(input, { target: { value: "Mượn thêm bàn ghế" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: `Tạo ${steps.length} bước` }));
    const [{ parent, steps: sub }] = mutate.mock.calls[0];
    expect(parent).toMatchObject({ title: "Chuẩn bị cho Giỗ ông", date_id: "d1", due_date: "2099-12-20" });
    expect(sub.map((s: { title: string }) => s.title)).toEqual([...steps.slice(1), "Mượn thêm bàn ghế"]);
  });
});
