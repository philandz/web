import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import enFocus from "@/locales/en/focus.json";
import viFocus from "@/locales/vi/focus.json";
import { normalizeHabit, type LiveSession } from "@/services/focus-service";

import { HabitCard } from "./habit-card";
import { HabitDialog } from "./habit-dialog";
import { PomodoroTimer } from "./pomodoro-view";

const save = vi.fn();
const act = vi.fn();
let current: LiveSession | null = null;
vi.mock("@/modules/focus/hooks", () => ({
  useSaveHabitMutation: () => ({ mutate: save, isPending: false }),
  useCurrentSessionQuery: () => ({ data: current, refetch: vi.fn(() => Promise.resolve()) }),
  useSessionsQuery: () => ({ data: [] }),
  useSessionActionMutation: () => ({ mutate: act, isPending: false }),
}));
vi.mock("@/modules/planner/hooks", () => ({ useTasksQuery: () => ({ data: [] }), useTaskQuery: () => ({ data: undefined }) }));
vi.mock("@/modules/workspace/hooks", () => ({ useVisibleModules: () => new Set(["focus"]) }));
vi.mock("@/components/state/toast-provider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));

const wrap = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="en" messages={{ focus: enFocus }} timeZone="UTC">
      {ui}
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  save.mockReset();
  act.mockReset();
  current = null;
});
afterEach(cleanup);

describe("PomodoroTimer", () => {
  it("starts a focus session with the chosen label", () => {
    wrap(<PomodoroTimer orgId="o1" />);
    expect(screen.getByText("25:00")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("What will you work on? (optional)"), { target: { value: "Viết báo cáo" } });
    fireEvent.click(screen.getByText("Start"));
    expect(act.mock.calls[0][0]).toMatchObject({
      action: "start",
      orgId: "o1",
      input: { kind: "focus", planned_minutes: 25, label: "Viết báo cáo" },
    });
  });

  it("switches to a break and shows a running session from the server", () => {
    wrap(<PomodoroTimer orgId="o1" />);
    fireEvent.click(screen.getByRole("tab", { name: "Short break" }));
    expect(screen.getByText("05:00")).toBeTruthy();
    cleanup();
    current = {
      id: "s1", org_id: "o1", user_id: "u", kind: "focus", planned_minutes: 25, started_at: 0, paused_at: 0,
      paused_seconds: 0, ended_at: 0, status: "paused", task_id: "", label: "Đọc", note: "",
      elapsed_seconds: 600, remaining_seconds: 900, server_now: 600, fetched_at: Date.now(),
    };
    wrap(<PomodoroTimer orgId="o1" />);
    expect(screen.getByText("15:00")).toBeTruthy();
    fireEvent.click(screen.getByText("Resume"));
    expect(act.mock.calls[0][0]).toEqual({ action: "resume", id: "s1" });
  });
});

describe("HabitCard", () => {
  it("checks a yes/no habit and steps a counted one", () => {
    const onSet = vi.fn();
    const read = normalizeHabit({ id: "r", name: "Read", kind: "check", streak: 3 });
    wrap(<HabitCard habit={read} today="2026-12-02" canEdit onSet={onSet} onOpen={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText("3 days")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Mark done today"));
    expect(onSet).toHaveBeenLastCalledWith(1);
    cleanup();
    const water = normalizeHabit({ id: "w", name: "Water", kind: "count", target: 8, unit: "glasses", today_value: 3, period_value: 3 });
    wrap(<HabitCard habit={water} today="2026-12-02" canEdit onSet={onSet} onOpen={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText("8 glasses / day")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("More"));
    expect(onSet).toHaveBeenLastCalledWith(4);
  });

  it("is read-only for other people's habits", () => {
    const onSet = vi.fn();
    const h = normalizeHabit({ id: "r", name: "Read", kind: "check" });
    wrap(<HabitCard habit={h} today="2026-12-02" canEdit={false} onSet={onSet} onOpen={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("Mark done today"));
    expect(onSet).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Actions")).toBeNull();
  });
});

describe("HabitDialog", () => {
  it("creates a weekly habit from a template", () => {
    wrap(<HabitDialog open orgId="o1" onClose={vi.fn()} />);
    fireEvent.click(screen.getByText("Gym"));
    fireEvent.click(screen.getByText("Save"));
    expect(save.mock.calls[0][0].input).toMatchObject({ name: "Gym", kind: "check", period: "week", target: 3 });
  });
});

describe("focus messages", () => {
  it("has the same keys in both languages", () => {
    const keys = (o: object, p = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    expect(keys(viFocus).sort()).toEqual(keys(enFocus).sort());
  });
});
