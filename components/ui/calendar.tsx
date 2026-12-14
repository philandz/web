"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import {
  addDays,
  addMonths,
  compareYmd,
  formatLong,
  fromYmd,
  inBounds,
  monthGrid,
  monthTitle,
  todayYmd,
  weekdayLabels,
  type Ymd,
} from "@/lib/date/calendar";
import { lunarCellLabel } from "@/lib/lunar";
import { cn } from "@/lib/utils";

export interface CalendarProps {
  /** Selected day (single mode). */
  value?: Ymd | null;
  /** Highlighted span (range mode); `value` is then the end being edited. */
  range?: { from?: Ymd | null; to?: Ymd | null };
  onSelect: (ymd: Ymd) => void;
  min?: Ymd | null;
  max?: Ymd | null;
  /** Month shown first; defaults to the value's month, else today's. */
  defaultMonth?: Ymd | null;
  /** Focus the selected (or today's) day when the calendar opens. */
  autoFocus?: boolean;
  /** Show the lunar day under each day (ADR-0004). */
  lunar?: boolean;
  className?: string;
}

/**
 * Month grid, Monday first. Keyboard: arrows move a day / a week, PageUp/PageDown
 * a month (with Shift a year), Home/End the start/end of the week, Enter picks.
 */
export function Calendar({ value, range, onSelect, min, max, defaultMonth, autoFocus, lunar = false, className }: CalendarProps) {
  const locale = useLocale();
  const t = useTranslations("common.calendar");
  const today = todayYmd();
  const initial = fromYmd(defaultMonth ?? value ?? range?.from ?? today) ?? new Date();
  const [view, setView] = React.useState({ year: initial.getFullYear(), month: initial.getMonth() });
  const [focused, setFocused] = React.useState<Ymd>(value ?? range?.from ?? today);
  const gridRef = React.useRef<HTMLDivElement>(null);
  const wantFocus = React.useRef(Boolean(autoFocus));

  const cells = React.useMemo(() => monthGrid(view.year, view.month), [view]);
  const weekdays = React.useMemo(() => weekdayLabels(locale), [locale]);

  React.useEffect(() => {
    if (!wantFocus.current) return;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-ymd="${focused}"]`)?.focus();
  }, [focused, view]);

  function show(ymd: Ymd) {
    const d = fromYmd(ymd)!;
    setView({ year: d.getFullYear(), month: d.getMonth() });
  }

  function moveFocus(next: Ymd) {
    wantFocus.current = true;
    setFocused(next);
    const d = fromYmd(next)!;
    if (d.getFullYear() !== view.year || d.getMonth() !== view.month) show(next);
  }

  function stepMonth(dir: 1 | -1) {
    const next = new Date(view.year, view.month + dir, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const d = fromYmd(focused)!;
    const weekday = (d.getDay() + 6) % 7;
    const moves: Record<string, () => Ymd> = {
      ArrowLeft: () => addDays(focused, -1),
      ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7),
      ArrowDown: () => addDays(focused, 7),
      PageUp: () => addMonths(focused, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focused, e.shiftKey ? 12 : 1),
      Home: () => addDays(focused, -weekday),
      End: () => addDays(focused, 6 - weekday),
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      moveFocus(move());
    }
  }

  const from = range?.from ?? null;
  const to = range?.to ?? null;
  const prevDisabled = Boolean(min) && compareYmd(`${view.year}-${String(view.month + 1).padStart(2, "0")}-01`, min!) <= 0;
  const lastOfMonth = new Date(view.year, view.month + 1, 0);
  const nextDisabled =
    Boolean(max) &&
    compareYmd(
      `${lastOfMonth.getFullYear()}-${String(lastOfMonth.getMonth() + 1).padStart(2, "0")}-${String(lastOfMonth.getDate()).padStart(2, "0")}`,
      max!
    ) >= 0;

  return (
    <div className={cn("select-none p-3", lunar ? "w-[19.5rem]" : "w-[17.5rem]", className)} data-testid="calendar">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => stepMonth(-1)}
          disabled={prevDisabled}
          aria-label={t("prevMonth")}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-sm font-semibold text-foreground first-letter:uppercase" aria-live="polite">
          {monthTitle(view.year, view.month, locale)}
        </p>
        <button
          type="button"
          onClick={() => stepMonth(1)}
          disabled={nextDisabled}
          aria-label={t("nextMonth")}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground" aria-hidden>
        {weekdays.map((w) => (
          <span key={w} className="py-1">
            {w}
          </span>
        ))}
      </div>

      <div ref={gridRef} role="grid" aria-label={monthTitle(view.year, view.month, locale)} onKeyDown={onKeyDown} className="grid grid-cols-7 gap-y-0.5">
        {cells.map((c) => {
          const disabled = !inBounds(c.ymd, min, max);
          const selected = c.ymd === value || c.ymd === from || c.ymd === to;
          const inRange = Boolean(from && to) && compareYmd(c.ymd, from!) > 0 && compareYmd(c.ymd, to!) < 0;
          const isToday = c.ymd === today;
          return (
            <button
              key={c.ymd}
              type="button"
              role="gridcell"
              data-ymd={c.ymd}
              tabIndex={c.ymd === focused ? 0 : -1}
              disabled={disabled}
              aria-selected={selected}
              aria-current={isToday ? "date" : undefined}
              aria-label={formatLong(c.ymd, locale)}
              onClick={() => onSelect(c.ymd)}
              onFocus={() => setFocused(c.ymd)}
              className={cn(
                "relative mx-auto flex items-center justify-center rounded-lg text-sm tabular-nums transition-colors",
                lunar ? "h-11 w-10 flex-col leading-tight" : "h-9 w-9",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                c.inMonth ? "text-foreground" : "text-muted-foreground/50",
                inRange && "rounded-none bg-primary/10",
                !selected && !disabled && "hover:bg-muted",
                selected && "bg-primary font-semibold text-primary-foreground",
                disabled && "cursor-not-allowed opacity-30"
              )}
            >
              {c.day}
              {lunar ? (
                <span
                  className={cn(
                    "text-[9px] font-normal",
                    selected ? "text-primary-foreground/80" : "text-muted-foreground",
                    lunarCellLabel(c.ymd).includes("/") && !selected && "font-semibold text-primary"
                  )}
                  aria-hidden
                >
                  {lunarCellLabel(c.ymd)}
                </span>
              ) : null}
              {isToday && !selected ? (
                <span
                  className={cn(
                    "absolute h-1 w-1 rounded-full bg-primary",
                    lunar ? "right-1 top-1" : "bottom-1 left-1/2 -translate-x-1/2"
                  )}
                  aria-hidden
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
