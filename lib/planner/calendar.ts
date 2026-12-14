import type { EventInput as FcEventInput } from "@fullcalendar/core";

import { addDays, addMonths } from "@/lib/date/calendar";
import { inkOnColour } from "@/lib/themes/css";
import { parseRule } from "@/lib/transactions/recurrence";
import type { DebtAccount } from "@/services/debt-service";
import type { AgendaItem, CalendarEvent, EventInput } from "@/services/planner-service";
import type { Transaction } from "@/services/transaction-service";

/** Layers the calendar can show (M4). Finance is read-only and built here from the budget APIs. */
export type Layer = "event" | "task" | "date" | "finance";
export const LAYERS: Layer[] = ["event", "task", "date", "finance"];
export const FINANCE_COLOR = "#16A34A";

/** A finance obligation on the calendar: next recurring transactions and loan payments. */
export interface FinanceItem {
  kind: "recurring" | "debt";
  id: string;
  budgetId: string;
  title: string;
  date: string;
  amount: number;
  currency: string;
  type: "income" | "expense" | string;
}

/** What a calendar entry stands for (kept in `extendedProps.ref`). */
export type CalRef = { source: "agenda"; item: AgendaItem } | { source: "finance"; item: FinanceItem };

const MAX_FINANCE_PER_SERIES = 60;

/** Date of the k-th step after `anchor`; months clamp to the month's end like the entry service. */
function step(anchor: string, freq: string, k: number): string {
  if (freq === "DAILY") return addDays(anchor, k);
  if (freq === "WEEKLY") return addDays(anchor, 7 * k);
  return addMonths(anchor, freq === "YEARLY" ? 12 * k : k);
}

/** Recurring transactions from their next occurrence on, and each loan's next payment, in range. */
export function financeItems(
  recurring: Transaction[],
  debts: DebtAccount[],
  currencyOf: (budgetId: string) => string,
  from: string,
  to: string,
): FinanceItem[] {
  const out: FinanceItem[] = [];
  for (const t of recurring) {
    const rule = parseRule(t.recurrenceRule);
    if (!rule || !t.nextOccurrence) continue;
    for (let k = 0; k < MAX_FINANCE_PER_SERIES; k++) {
      const d = step(t.nextOccurrence, rule.freq, k * rule.interval);
      if (d > to) break;
      if (d >= from) {
        out.push({
          kind: "recurring",
          id: t.id,
          budgetId: t.budgetId,
          title: t.description,
          date: d,
          amount: t.amount,
          currency: currencyOf(t.budgetId),
          type: t.type,
        });
      }
    }
  }
  for (const a of debts) {
    const due = a.nextDue?.dueDate;
    if (a.status !== "active" || !due || due < from || due > to) continue;
    out.push({
      kind: "debt",
      id: a.id,
      budgetId: a.budgetId,
      title: a.name,
      date: due,
      amount: a.nextDue!.totalMinor,
      currency: a.currency || "VND",
      type: "expense",
    });
  }
  return out.sort((x, y) => x.date.localeCompare(y.date));
}

/** FullCalendar entries. All-day ends are exclusive there, inclusive in the API. */
export function toFcEvents(
  items: AgendaItem[],
  finance: FinanceItem[],
  layers: Set<Layer>,
  hiddenCalendars: Set<string>,
): FcEventInput[] {
  const out: FcEventInput[] = [];
  for (const it of items) {
    if (!layers.has(it.kind)) continue;
    if (it.kind === "event" && hiddenCalendars.has(it.calendar_id)) continue;
    const timed = !it.all_day && Boolean(it.start_time);
    out.push({
      id: `${it.kind}:${it.id}:${it.occurrence_date || it.start_date}`,
      title: it.title,
      start: timed ? `${it.start_date}T${it.start_time}` : it.start_date,
      end: timed
        ? `${it.end_date}T${it.end_time || it.start_time}`
        : addDays(it.end_date || it.start_date, 1),
      allDay: !timed,
      backgroundColor: it.color || undefined,
      borderColor: it.color || undefined,
      // Text picked against the event's own colour (user calendars included): white on a light
      // green was 2.27:1.
      textColor: inkOnColour(it.color),
      editable: (it.kind === "event" || (it.kind === "task" && !it.done)),
      durationEditable: it.kind === "event",
      classNames: [`cal-${it.kind}`, ...(it.done ? ["cal-done"] : [])],
      extendedProps: { ref: { source: "agenda", item: it } satisfies CalRef },
    });
  }
  if (layers.has("finance")) {
    for (const f of finance) {
      out.push({
        id: `${f.kind}:${f.id}:${f.date}`,
        title: f.title,
        start: f.date,
        allDay: true,
        backgroundColor: FINANCE_COLOR,
        borderColor: FINANCE_COLOR,
        textColor: inkOnColour(FINANCE_COLOR),
        editable: false,
        classNames: ["cal-finance"],
        extendedProps: { ref: { source: "finance", item: f } satisfies CalRef },
      });
    }
  }
  return out;
}

// -- event form ------------------------------------------------------------------------------

export interface EventFormState {
  title: string;
  calendarId: string;
  allDay: boolean;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  repeatFreq: string;
  repeatInterval: number;
  repeatUntil: string;
  location: string;
  note: string;
}

export function emptyEventForm(over: Partial<EventFormState> = {}): EventFormState {
  return {
    title: "",
    calendarId: "",
    allDay: true,
    startDate: "",
    endDate: "",
    startTime: "09:00",
    endTime: "10:00",
    repeatFreq: "",
    repeatInterval: 1,
    repeatUntil: "",
    location: "",
    note: "",
    ...over,
  };
}

/** The form for a series, or for one occurrence of it (`item` = what the calendar shows). */
export function eventForm(e: CalendarEvent, occurrence?: AgendaItem): EventFormState {
  const rule = parseRule(e.repeat);
  const src = occurrence ?? {
    title: e.title,
    all_day: e.all_day,
    start_date: e.start_date,
    end_date: e.end_date,
    start_time: e.start_time,
    end_time: e.end_time,
    location: e.location,
  };
  return {
    title: src.title,
    calendarId: e.calendar_id,
    allDay: src.all_day,
    startDate: src.start_date,
    endDate: src.end_date,
    startTime: src.start_time || "09:00",
    endTime: src.end_time || "10:00",
    repeatFreq: rule ? `FREQ=${rule.freq}` : "",
    repeatInterval: rule?.interval ?? 1,
    repeatUntil: e.repeat_until,
    location: src.location,
    note: e.note,
  };
}

export type EventFormError = "title" | "start" | "end";

export function toEventInput(f: EventFormState): { input: EventInput } | { error: EventFormError } {
  if (!f.title.trim()) return { error: "title" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.startDate)) return { error: "start" };
  const end = f.endDate || f.startDate;
  if (end < f.startDate || (!f.allDay && end === f.startDate && f.endTime < f.startTime)) return { error: "end" };
  const interval = Math.max(1, Math.min(999, f.repeatInterval || 1));
  return {
    input: {
      calendar_id: f.calendarId,
      title: f.title.trim(),
      note: f.note.trim(),
      location: f.location.trim(),
      all_day: f.allDay,
      start_date: f.startDate,
      end_date: end,
      start_time: f.allDay ? "" : f.startTime,
      end_time: f.allDay ? "" : f.endTime,
      repeat: f.repeatFreq ? (interval > 1 ? `${f.repeatFreq};INTERVAL=${interval}` : f.repeatFreq) : "",
      repeat_until: f.repeatFreq ? f.repeatUntil : "",
    },
  };
}

/** Splits a FullCalendar date ("2026-12-05" or "2026-12-05T19:00:00…") into date and HH:MM. */
export function splitFc(value: string): { date: string; time: string } {
  return { date: value.slice(0, 10), time: value.length > 10 ? value.slice(11, 16) : "" };
}

/**
 * The input after dragging an occurrence: same event, new dates/times. `end` is FullCalendar's
 * (exclusive for all-day; may be empty for a zero-length move).
 */
export function movedInput(
  e: CalendarEvent,
  item: AgendaItem,
  start: string,
  end: string,
  allDay: boolean,
  series: boolean,
): EventInput {
  if (series) return shiftedSeries(e, item, start, end, allDay);
  const s = splitFc(start);
  const days = Math.round((Date.parse(item.end_date) - Date.parse(item.start_date)) / 86_400_000);
  const en = end ? splitFc(end) : null;
  const endDate = allDay ? (en ? addDays(en.date, -1) : addDays(s.date, days)) : (en?.date ?? s.date);
  const base: EventInput = {
    calendar_id: e.calendar_id,
    title: item.title,
    note: e.note,
    location: item.location,
    all_day: allDay,
    start_date: s.date,
    end_date: endDate < s.date ? s.date : endDate,
    start_time: allDay ? "" : s.time,
    end_time: allDay ? "" : (en?.time ?? s.time),
    repeat: series ? e.repeat : "",
    repeat_until: series ? e.repeat_until : "",
  };
  return base;
}

const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** Dragging one occurrence with "all occurrences": the whole series moves by the same days. */
export function shiftedSeries(e: CalendarEvent, item: AgendaItem, start: string, end: string, allDay: boolean): EventInput {
  const moved = movedInput(e, item, start, end, allDay, false);
  const shift = dayDiff(item.start_date, moved.start_date);
  const length = dayDiff(moved.start_date, moved.end_date ?? moved.start_date);
  const startDate = addDays(e.start_date, shift);
  return {
    ...moved,
    title: e.title,
    location: e.location,
    start_date: startDate,
    end_date: addDays(startDate, length),
    repeat: e.repeat,
    repeat_until: e.repeat_until ? addDays(e.repeat_until, shift) : "",
  };
}

/** One line of the day panel (ADR-0006, canvas "Lịch"): agenda items and read-only finance items. */
export interface DayLine {
  key: string;
  when: string; // "09:00" or "" for all-day
  title: string;
  layer: Layer;
  amount?: number;
  currency?: string;
  type?: string;
  done?: boolean;
}

/** Everything on `ymd` in the visible layers, all-day first, then by time. */
export function dayAgenda(items: AgendaItem[], finance: FinanceItem[], ymd: string, layers: Set<Layer>, hidden: Set<string> = new Set()): DayLine[] {
  const lines: DayLine[] = [];
  for (const it of items) {
    const layer = it.kind as Layer;
    if (!layers.has(layer) || hidden.has(it.calendar_id)) continue;
    const end = it.end_date || it.start_date;
    if (it.start_date > ymd || end < ymd) continue;
    lines.push({ key: `${it.kind}-${it.id}-${it.occurrence_date}`, when: it.all_day ? "" : it.start_time.slice(0, 5), title: it.title, layer, done: it.done });
  }
  if (layers.has("finance")) {
    for (const f of finance) {
      if (f.date !== ymd) continue;
      lines.push({ key: `fin-${f.kind}-${f.id}`, when: "", title: f.title, layer: "finance", amount: f.amount, currency: f.currency, type: f.type });
    }
  }
  return lines.sort((a, b) => (a.when === b.when ? 0 : a.when === "" ? -1 : b.when === "" ? 1 : a.when.localeCompare(b.when)));
}
