import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import enCommon from "@/locales/en/common.json";
import enPlanner from "@/locales/en/planner.json";
import type { AgendaItem, CalendarEvent } from "@/services/planner-service";

import { EventDialog } from "./event-dialog";

const save = vi.fn();
const remove = vi.fn();
vi.mock("@/modules/planner/hooks", () => ({
  useCalendarsQuery: () => ({ data: [{ id: "c1", name: "Lịch chung", color: "#2F62D9", is_default: true }] }),
  useSaveEventMutation: () => ({ mutate: save, isPending: false }),
  useDeleteEventMutation: () => ({ mutate: remove, isPending: false }),
}));
vi.mock("@/components/state/toast-provider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

const wrap = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="en" messages={{ planner: enPlanner, common: enCommon }} timeZone="UTC">
      {ui}
    </NextIntlClientProvider>,
  );

const series: CalendarEvent = {
  id: "e1", org_id: "o", calendar_id: "c1", title: "Họp", note: "", location: "", all_day: false,
  start_date: "2026-12-01", end_date: "2026-12-01", start_time: "19:00", end_time: "20:00", tz: "Asia/Ho_Chi_Minh",
  repeat: "FREQ=WEEKLY", repeat_until: "", created_by: "u", created_at: 0, updated_at: 0,
};
const occ: AgendaItem = {
  kind: "event", id: "e1", occurrence_date: "2026-12-15", title: "Họp", calendar_id: "c1", color: "", all_day: false,
  start_date: "2026-12-15", end_date: "2026-12-15", start_time: "19:00", end_time: "20:00", repeating: true, done: false,
  date_kind: "", location: "", is_exception: false,
};

beforeEach(() => {
  save.mockReset();
  remove.mockReset();
});
afterEach(cleanup);

describe("EventDialog", () => {
  it("creates an all-day event", () => {
    wrap(<EventDialog open orgId="o" defaults={{ calendarId: "c1", startDate: "2026-12-24", endDate: "2026-12-25" }} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Event name"), { target: { value: "Giáng sinh" } });
    fireEvent.click(screen.getByText("Save"));
    expect(save.mock.calls[0][0]).toMatchObject({
      id: undefined,
      input: { title: "Giáng sinh", all_day: true, start_date: "2026-12-24", end_date: "2026-12-25", calendar_id: "c1" },
    });
  });

  it("asks the scope for an occurrence and sends it", () => {
    wrap(<EventDialog open orgId="o" event={series} occurrence={occ} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Event name"), { target: { value: "Họp (dời)" } });
    fireEvent.click(screen.getByText("Save"));
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("This occurrence"));
    expect(save.mock.calls[0][0]).toMatchObject({ id: "e1", scope: "this", occurrenceDate: "2026-12-15", input: { title: "Họp (dời)", start_date: "2026-12-15" } });
  });

  it("all occurrences keeps the series start", () => {
    wrap(<EventDialog open orgId="o" event={series} occurrence={occ} onClose={vi.fn()} />);
    fireEvent.click(screen.getByText("Save"));
    fireEvent.click(screen.getByText("All occurrences"));
    expect(save.mock.calls[0][0]).toMatchObject({ scope: "all", input: { start_date: "2026-12-01" } });
  });
});
