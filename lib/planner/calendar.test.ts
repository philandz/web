import { describe, expect, it } from "vitest";

import { contrast } from "@/lib/themes/css";
import type { DebtAccount } from "@/services/debt-service";
import type { AgendaItem, CalendarEvent } from "@/services/planner-service";
import type { Transaction } from "@/services/transaction-service";

import { dayAgenda, emptyEventForm, eventForm, FINANCE_COLOR, financeItems, LAYERS, movedInput, toEventInput, toFcEvents } from "./calendar";
import { PROJECT_COLORS } from "@/components/planner/project-dialog";

const item = (over: Partial<AgendaItem>): AgendaItem => ({
  kind: "event", id: "e1", occurrence_date: "2026-12-15", title: "Họp", calendar_id: "c1", color: "#2F62D9",
  all_day: false, start_date: "2026-12-15", end_date: "2026-12-15", start_time: "19:00", end_time: "20:00",
  repeating: true, done: false, date_kind: "", location: "", is_exception: false, ...over,
});

const event: CalendarEvent = {
  id: "e1", org_id: "o", calendar_id: "c1", title: "Họp", note: "n", location: "", all_day: false,
  start_date: "2026-12-01", end_date: "2026-12-01", start_time: "19:00", end_time: "20:00", tz: "Asia/Ho_Chi_Minh",
  repeat: "FREQ=WEEKLY", repeat_until: "", created_by: "u", created_at: 0, updated_at: 0,
};

describe("toFcEvents", () => {
  it("picks the event text against the event's own colour (QA 2026-12-04)", () => {
    // The two QA found, every calendar/project colour on offer, and a few a user could set.
    const colours = ["#22c55e", "#d63a72", ...PROJECT_COLORS, "#ffffff", "#000000", "#777777", "#ffff00", "#2563eb"];
    const fc = toFcEvents(
      colours.map((color, i) => item({ id: `e${i}`, color })),
      [],
      new Set(["event"]),
      new Set(),
    );
    // Every colour a user could pick, in steps: one of the two inks always reaches 4.5:1.
    for (let v = 0; v < 0x1000; v += 7) {
      const hex = `#${[...v.toString(16).padStart(3, "0")].map((c) => c + c).join("")}`;
      const [one] = toFcEvents([item({ color: hex })], [], new Set(["event"]), new Set());
      expect(contrast(String(one.textColor), hex), hex).toBeGreaterThanOrEqual(4.5);
    }
    for (const e of fc) {
      expect(contrast(String(e.textColor), String(e.backgroundColor)), `${e.backgroundColor}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(fc[0].textColor).toBe("#000000"); // dark ink on the light green, not white
    // No colour of its own: the theme's default (primary + primary-foreground) applies.
    expect(toFcEvents([item({ color: "" })], [], new Set(["event"]), new Set())[0].textColor).toBeUndefined();
  });

  it("finance events read too", () => {
    const fc = toFcEvents([], [{ kind: "recurring", id: "r", title: "Rent", date: "2026-12-15", amount: 1 } as never], new Set(["finance"]), new Set());
    expect(contrast(String(fc[0].textColor), FINANCE_COLOR)).toBeGreaterThanOrEqual(4.5);
  });

  it("maps layers, all-day ends and hidden calendars", () => {
    const fc = toFcEvents(
      [item({}), item({ kind: "date", id: "d1", all_day: true, start_time: "", end_time: "", color: "#D63A72" }), item({ calendar_id: "c2", id: "e2" })],
      [],
      new Set(["event", "date"]),
      new Set(["c2"]),
    );
    expect(fc.map((e) => e.id)).toEqual(["event:e1:2026-12-15", "date:d1:2026-12-15"]);
    expect(fc[0]).toMatchObject({ start: "2026-12-15T19:00", end: "2026-12-15T20:00", allDay: false, editable: true });
    expect(fc[1]).toMatchObject({ start: "2026-12-15", end: "2026-12-16", allDay: true, editable: false });
  });
});

describe("financeItems", () => {
  it("expands recurring transactions and adds loan payments", () => {
    const tx = { id: "t", budgetId: "b", description: "Tiền nhà", amount: 5, type: "expense", recurrenceRule: "FREQ=MONTHLY", nextOccurrence: "2026-01-31" } as Transaction;
    const debt = { id: "a", budgetId: "d", name: "Vay nhà", currency: "VND", status: "active", nextDue: { dueDate: "2026-02-15", totalMinor: 9 } } as unknown as DebtAccount;
    const out = financeItems([tx], [debt], () => "VND", "2026-02-01", "2026-04-30");
    expect(out.map((f) => [f.kind, f.date])).toEqual([
      ["debt", "2026-02-15"],
      ["recurring", "2026-02-28"],
      ["recurring", "2026-03-31"],
      ["recurring", "2026-04-30"],
    ]);
  });
});

describe("event form", () => {
  it("builds input and refuses bad times", () => {
    const f = emptyEventForm({ title: "Đi Đà Lạt", startDate: "2026-12-24", endDate: "2026-12-26" });
    expect(toEventInput(f)).toEqual({ input: expect.objectContaining({ all_day: true, start_time: "", end_date: "2026-12-26" }) });
    expect(toEventInput({ ...f, allDay: false, endDate: "", startTime: "10:00", endTime: "09:00" })).toEqual({ error: "end" });
    expect(toEventInput({ ...f, title: " " })).toEqual({ error: "title" });
    const weekly = toEventInput({ ...f, repeatFreq: "FREQ=WEEKLY", repeatInterval: 2, repeatUntil: "2027-03-01" });
    expect("input" in weekly && weekly.input.repeat).toBe("FREQ=WEEKLY;INTERVAL=2");
  });

  it("edits one occurrence from what the calendar shows", () => {
    const f = eventForm(event, item({ start_date: "2026-12-16", end_date: "2026-12-16", start_time: "08:00", is_exception: true }));
    expect(f).toMatchObject({ startDate: "2026-12-16", startTime: "08:00", repeatFreq: "FREQ=WEEKLY", note: "n" });
  });
});

describe("dragging", () => {
  it("moves one occurrence", () => {
    expect(movedInput(event, item({}), "2026-12-16T08:00:00", "2026-12-16T09:30:00", false, false)).toMatchObject({
      start_date: "2026-12-16", start_time: "08:00", end_time: "09:30", repeat: "",
    });
  });

  it("moves the whole series by the same days", () => {
    expect(movedInput(event, item({}), "2026-12-17T19:00:00", "2026-12-17T20:00:00", false, true)).toMatchObject({
      start_date: "2026-12-03", end_date: "2026-12-03", start_time: "19:00", repeat: "FREQ=WEEKLY",
    });
  });

  it("all-day drops keep the length", () => {
    const allDay = item({ all_day: true, start_time: "", end_time: "", start_date: "2026-12-24", end_date: "2026-12-26" });
    expect(movedInput({ ...event, all_day: true }, allDay, "2026-12-25", "2026-12-28", true, false)).toMatchObject({
      start_date: "2026-12-25", end_date: "2026-12-27",
    });
  });
});

describe("dayAgenda", () => {
  const base = { calendar_id: "c", color: "", repeating: false, done: false, date_kind: "", location: "", is_exception: false, end_time: "" };
  const items = [
    { ...base, kind: "event" as const, id: "e1", occurrence_date: "2026-12-03", title: "Họp", all_day: false, start_date: "2026-12-03", end_date: "2026-12-03", start_time: "10:00:00" },
    { ...base, kind: "date" as const, id: "d1", occurrence_date: "2026-12-03", title: "Giỗ", all_day: true, start_date: "2026-12-03", end_date: "", start_time: "" },
    { ...base, kind: "task" as const, id: "t1", occurrence_date: "2026-12-04", title: "Mai", all_day: true, start_date: "2026-12-04", end_date: "", start_time: "" },
  ];
  const fin = [{ kind: "debt" as const, id: "l", budgetId: "b", title: "Trả góp", date: "2026-12-03", amount: 9, currency: "VND", type: "expense" }];
  it("lists the day's items, all-day first, with finance", () => {
    const lines = dayAgenda(items, fin, "2026-12-03", new Set(LAYERS));
    expect(lines.map((l) => [l.title, l.when])).toEqual([["Giỗ", ""], ["Trả góp", ""], ["Họp", "10:00"]]);
  });
  it("respects hidden layers", () => {
    expect(dayAgenda(items, fin, "2026-12-03", new Set(["event"] as const)).map((l) => l.title)).toEqual(["Họp"]);
  });
});
