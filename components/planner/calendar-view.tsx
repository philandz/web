"use client";

import { useMemo, useRef } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import viLocale from "@fullcalendar/core/locales/vi";
import type {
  DateSelectArg,
  DatesSetArg,
  EventClickArg,
  EventDropArg,
  EventInput as FcEventInput,
} from "@fullcalendar/core";
import type { EventResizeDoneArg } from "@fullcalendar/interaction";

import { lunarCellLabel } from "@/lib/lunar";
import { cn } from "@/lib/utils";

export type CalendarViewName = "dayGridMonth" | "timeGridWeek" | "timeGridDay" | "listMonth";

export interface CalendarViewHandle {
  today: () => void;
  prev: () => void;
  next: () => void;
  changeView: (v: CalendarViewName) => void;
}

/**
 * FullCalendar with the app's theme, Vietnamese locale, Monday first and the lunar day in each
 * cell (Life OS M4.3). Client-only: load it with next/dynamic.
 */
export default function CalendarView({
  events,
  locale,
  view,
  onRange,
  onSelect,
  onClick,
  onDrop,
  onResize,
  apiRef,
}: {
  events: FcEventInput[];
  locale: string;
  view: CalendarViewName;
  onRange: (from: string, to: string, title: string) => void;
  onSelect: (arg: DateSelectArg) => void;
  onClick: (arg: EventClickArg) => void;
  onDrop: (arg: EventDropArg) => void;
  onResize: (arg: EventResizeDoneArg) => void;
  apiRef: React.MutableRefObject<CalendarViewHandle | null>;
}) {
  const ref = useRef<FullCalendar>(null);
  const plugins = useMemo(() => [dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin], []);

  apiRef.current = {
    today: () => ref.current?.getApi().today(),
    prev: () => ref.current?.getApi().prev(),
    next: () => ref.current?.getApi().next(),
    changeView: (v) => ref.current?.getApi().changeView(v),
  };

  return (
    <div className="philandz-calendar">
      <FullCalendar
        ref={ref}
        plugins={plugins}
        initialView={view}
        locales={[viLocale]}
        locale={locale === "vi" ? "vi" : "en"}
        firstDay={1}
        headerToolbar={false}
        height="auto"
        nowIndicator
        selectable
        selectMirror
        editable
        eventResizableFromStart={false}
        dayMaxEvents={4}
        // FullCalendar's "+ more" is an <a> with aria-expanded but no role; it opens a popover.
        moreLinkDidMount={(arg) => arg.el.setAttribute("role", "button")}
        slotMinTime="06:00:00"
        scrollTime="07:00:00"
        events={events}
        datesSet={(arg: DatesSetArg) => {
          const from = arg.startStr.slice(0, 10);
          // FullCalendar's end is exclusive.
          const end = new Date(arg.end.getTime() - 86_400_000);
          const to = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
          onRange(from, to, arg.view.title);
        }}
        select={onSelect}
        eventClick={onClick}
        eventDrop={onDrop}
        eventResize={onResize}
        dayCellContent={(arg) => {
          const d = arg.date;
          const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          const lunar = arg.view.type === "dayGridMonth" ? lunarCellLabel(ymd) : "";
          return (
            <span className="flex w-full items-baseline justify-between gap-1">
              <span>{arg.dayNumberText}</span>
              {lunar ? (
                <span className={cn("text-[10px] text-muted-foreground", lunar.includes("/") && "font-semibold text-primary")}>
                  {lunar}
                </span>
              ) : null}
            </span>
          );
        }}
      />
    </div>
  );
}
