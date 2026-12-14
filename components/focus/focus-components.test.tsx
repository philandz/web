import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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
let cityOn = false;
const catalog = {
  version: 1,
  total_minutes: 0,
  block: 3,
  min_minutes: 10,
  groups: ["home", "learning", "health", "culture", "nature"],
  templates: [
    { key: "hut", group_key: "home", tier: 1, min_minutes: 10, width: 1, depth: 1, unlock_minutes: 0, unlocked: true },
    { key: "townhouse", group_key: "home", tier: 2, min_minutes: 25, width: 1, depth: 1, unlock_minutes: 0, unlocked: true },
    { key: "big_tree", group_key: "nature", tier: 1, min_minutes: 10, width: 1, depth: 1, unlock_minutes: 0, unlocked: true },
    { key: "flower_garden", group_key: "nature", tier: 2, min_minutes: 25, width: 1, depth: 1, unlock_minutes: 0, unlocked: true },
  ],
};
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/modules/focus/hooks", () => ({
  useCityEnabled: () => cityOn,
  useFocusPrefsQuery: () => ({ data: { strict_mode: false, default_group: "home", city_enabled: cityOn } }),
  useCatalogQuery: () => ({ data: catalog }),
  useUpdatePrefsMutation: () => ({ mutate: vi.fn() }),
  useSaveHabitMutation: () => ({ mutate: save, isPending: false }),
  useCurrentSessionQuery: () => ({ data: current, refetch: vi.fn(() => Promise.resolve()) }),
  useSessionsQuery: () => ({ data: [] }),
  useSessionActionMutation: () => ({ mutate: act, isPending: false }),
}));
vi.mock("@/modules/planner/hooks", () => ({ useTasksQuery: () => ({ data: [] }), useTaskQuery: () => ({ data: undefined }) }));
vi.mock("@/modules/workspace/hooks", () => ({ useVisibleModules: () => new Set(["focus"]) }));
vi.mock("@/components/state/toast-provider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }) }));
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
  cityOn = false;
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

describe("PomodoroTimer with Focus City", () => {
  const running = (over: Partial<LiveSession> = {}): LiveSession => ({
    id: "s1", org_id: "o1", user_id: "u", kind: "focus", planned_minutes: 25, started_at: 0, paused_at: 0,
    paused_seconds: 0, ended_at: 0, status: "running", task_id: "", label: "", note: "",
    elapsed_seconds: 600, remaining_seconds: 900, server_now: 600, fetched_at: Date.now(), group_key: "home", ...over,
  });

  it("picks a group and a duration under one summary line, then starts", () => {
    cityOn = true;
    wrap(<PomodoroTimer orgId="o1" />);
    // Folded: the summary says what will be built.
    expect(screen.getByText("Townhouse")).toBeTruthy();
    expect(screen.queryByRole("radio", { name: /Nature/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Change/ }));
    expect(screen.getByText("Builds: Townhouse · 25 min")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /Nature/ }));
    fireEvent.click(screen.getByRole("radio", { name: "10′" }));
    expect(screen.getByText("Builds: Old tree · 10 min")).toBeTruthy();
    fireEvent.click(screen.getByText("Start"));
    expect(act.mock.calls[0][0]).toMatchObject({ action: "start", input: { kind: "focus", planned_minutes: 10, group_key: "nature" } });
  });

  it("has no early finish for focus, and giving up asks first, with Keep going as the main choice", () => {
    cityOn = true;
    current = running();
    wrap(<PomodoroTimer orgId="o1" />);
    expect(screen.queryByText("Done early")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Give up" }));
    expect(act).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Give up this session?")).toBeTruthy();
    fireEvent.click(within(dialog).getByText("Keep going"));
    expect(act).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Give up" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByText("Give up"));
    expect(act.mock.calls[0][0]).toEqual({ action: "cancel", id: "s1" });
  });

  it("asks in the first minute too (nothing is lost), and breaks can still end early", () => {
    cityOn = true;
    current = running({ elapsed_seconds: 20 });
    wrap(<PomodoroTimer orgId="o1" />);
    fireEvent.click(screen.getByRole("button", { name: "Give up" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Discard this session?")).toBeTruthy();
    fireEvent.click(within(dialog).getByText("Discard"));
    expect(act.mock.calls[0][0]).toEqual({ action: "cancel", id: "s1" });
    cleanup();
    current = running({ kind: "short_break", planned_minutes: 5 });
    wrap(<PomodoroTimer orgId="o1" />);
    expect(screen.getByText("End break")).toBeTruthy();
  });

  it("allows one pause, and says when a pause resumes by itself", () => {
    cityOn = true;
    current = running({ pauses_left: 0 });
    wrap(<PomodoroTimer orgId="o1" />);
    expect(screen.getByText("No pause left")).toBeTruthy();
    expect(screen.queryByText("Pause")).toBeNull();
    cleanup();
    current = running({ status: "paused", paused_at: 600, pauses_left: 0, pause_resumes_at: 900, server_now: 700 });
    wrap(<PomodoroTimer orgId="o1" />);
    expect(screen.getByText("Resumes by itself in 03:20")).toBeTruthy();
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

  it("names the last-7-days chart for screen readers, with no ARIA axe rejects (QA 2026-12-04)", async () => {
    const h = normalizeHabit({ id: "r", name: "Read", kind: "check", last7: [1, 0, 1, 1, 0, 1, 1] });
    const { container } = wrap(
      <HabitCard habit={h} today="2026-12-02" canEdit onSet={vi.fn()} onOpen={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />,
    );
    const chart = screen.getByRole("img", { name: "Last 7 days: goal met on 5 of 7 days" });
    expect(chart.querySelectorAll('[aria-hidden="true"]')).toHaveLength(7);
    const axe = (await import("axe-core")).default;
    const res = await axe.run(container, { runOnly: ["aria-prohibited-attr", "aria-allowed-attr", "role-img-alt"] });
    expect(res.violations.map((v) => v.id)).toEqual([]);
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
