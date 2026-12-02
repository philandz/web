import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import CalendarView, { type CalendarViewHandle } from "./calendar-view";

afterEach(cleanup);

describe("CalendarView", () => {
  it("renders the month with events and lunar days, and reports its range", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-02-10T03:00:00Z"));
    const onRange = vi.fn();
    const apiRef = { current: null } as React.MutableRefObject<CalendarViewHandle | null>;
    render(
      <CalendarView
        events={[{ id: "event:e1:2026-02-17", title: "Mùng 1 Tết", start: "2026-02-17", allDay: true }]}
        locale="vi"
        view="dayGridMonth"
        apiRef={apiRef}
        onRange={onRange}
        onSelect={vi.fn()}
        onClick={vi.fn()}
        onDrop={vi.fn()}
        onResize={vi.fn()}
      />,
    );
    expect(screen.getByText("Mùng 1 Tết")).toBeTruthy();
    // 17/02/2026 is lunar 1/1: the cell shows "1/1".
    expect(screen.getAllByText("1/1").length).toBeGreaterThan(0);
    expect(onRange).toHaveBeenCalled();
    const [from, to] = onRange.mock.calls[0];
    expect(from <= "2026-02-01" && to >= "2026-02-28").toBe(true);
    expect(apiRef.current).not.toBeNull();
    vi.useRealTimers();
  });
});
