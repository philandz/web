"use client";

import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useQueries } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, ChevronLeft, ChevronRight, Link2, Pencil, Plus } from "lucide-react";
import type { DateSelectArg, EventClickArg, EventDropArg } from "@fullcalendar/core";
import type { EventResizeDoneArg } from "@fullcalendar/interaction";

import { PageHeader } from "@/components/layout/page-header";
import type { CalendarViewHandle, CalendarViewName } from "@/components/planner/calendar-view";
import { CalendarDialog } from "@/components/planner/calendar-dialog";
import { EventDialog, ScopeDialog } from "@/components/planner/event-dialog";
import { IcsDialog } from "@/components/planner/ics-dialog";
import { TaskDialog } from "@/components/planner/task-dialog";
import { EmptyState } from "@/components/state/empty-state";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { acceptsManualEntries } from "@/lib/budget-types";
import { formatCurrency, useFormatLocale } from "@/lib/format";
import {
  financeItems,
  LAYERS,
  dayAgenda,
  movedInput,
  splitFc,
  toFcEvents,
  type CalRef,
  type Layer,
} from "@/lib/planner/calendar";
import { inputOf } from "@/lib/planner/tasks";
import { addDays, addMonths, todayYmd } from "@/lib/date/calendar";
import { isFeatureEnabled } from "@/lib/features";
import { toLunar } from "@/lib/lunar";
import { canChi, lunarDayVi, lunarMonthNameVi } from "@/lib/lunar/names";
import { debtKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";
import { useBudgetsQuery } from "@/modules/budget/hooks";
import { useAgendaQuery, useCalendarsQuery, useSaveEventMutation, useSaveTaskMutation } from "@/modules/planner/hooks";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";
import { useRecurringTransactionsQuery } from "@/modules/transaction/hooks";
import { useOrgModulesQuery } from "@/modules/workspace/hooks";
import { debtService } from "@/services/debt-service";
import {
  calendarService,
  taskService,
  type AgendaItem,
  type Calendar,
  type CalendarEvent,
  type EventScope,
  type Task,
} from "@/services/planner-service";

const CalendarView = dynamic(() => import("@/components/planner/calendar-view"), { ssr: false });

type PendingMove = { revert: () => void; event: CalendarEvent; item: AgendaItem; start: string; end: string; allDay: boolean };

/** Calendar of the selected org (Life OS M4). */
export default function CalendarPage() {
  const t = useTranslations("planner.calendar");
  const tShell = useTranslations("dashboard.shell");
  const locale = useLocale();
  const fmtLocale = useFormatLocale();
  const router = useRouter();
  const toast = useToast();
  const tenant = useTenantContext();
  const orgId = tenant.selectedOrgId;

  const { data: modules, isLoading: loadingModules } = useOrgModulesQuery(orgId);
  const plannerOn = Boolean(modules?.find((m) => m.key === "planner")?.enabled);

  const [range, setRange] = useState({ from: "", to: "", title: "" });
  const [view, setView] = useState<CalendarViewName>("dayGridMonth");
  const [layers, setLayers] = useState<Set<Layer>>(new Set(LAYERS));
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const apiRef = useRef<CalendarViewHandle | null>(null);
  // ADR-0006 (canvas "Lịch"): a day panel beside the month; clicking a day shows it there.
  const refreshed = isFeatureEnabled("uiRefresh");
  const [selectedDay, setSelectedDay] = useState(todayYmd());

  const { data: calendars = [] } = useCalendarsQuery(orgId, plannerOn);
  const { data: items = [], isError } = useAgendaQuery(orgId, range.from, range.to, plannerOn);

  // Finance layer (read-only): recurring transactions + loan payments of the org's budgets.
  const { data: paged } = useBudgetsQuery({ orgId: orgId ?? "", page: 1, pageSize: 50 });
  const budgets = useMemo(() => paged?.items ?? [], [paged]);
  const ledgerIds = useMemo(() => budgets.filter((b) => acceptsManualEntries(b.type)).map((b) => b.id), [budgets]);
  const { data: recurring = [] } = useRecurringTransactionsQuery(ledgerIds);
  const debtQueries = useQueries({
    queries: budgets
      .filter((b) => b.type === "debt")
      .map((b) => ({ queryKey: debtKeys.accounts(b.id), queryFn: () => debtService.listAccounts(b.id, true) })),
  });
  const debts = debtQueries.flatMap((q) => q.data ?? []);
  const currencyOf = useMemo(() => {
    const m = new Map(budgets.map((b) => [b.id, b.currency]));
    return (id: string) => m.get(id) ?? "VND";
  }, [budgets]);
  const finance = useMemo(
    () => (range.from ? financeItems(recurring, debts, currencyOf, range.from, range.to) : []),
    // debts is rebuilt every render; its contents follow debtQueries' data
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recurring, debtQueries.map((q) => q.dataUpdatedAt).join(), currencyOf, range.from, range.to],
  );

  const fcEvents = useMemo(() => toFcEvents(items, finance, layers, hidden), [items, finance, layers, hidden]);

  const saveEvent = useSaveEventMutation(orgId ?? "");
  const saveTask = useSaveTaskMutation(orgId ?? "");
  const [eventDialog, setEventDialog] = useState<{
    open: boolean;
    event?: CalendarEvent | null;
    occurrence?: AgendaItem | null;
    defaults?: Parameters<typeof EventDialog>[0]["defaults"];
  }>({ open: false });
  const [task, setTask] = useState<Task | null>(null);
  const [icsOpen, setIcsOpen] = useState(false);
  const [calendarDialog, setCalendarDialog] = useState<{ open: boolean; calendar?: Calendar | null }>({ open: false });
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const defaultCalendar = calendars.find((c) => c.is_default)?.id ?? "";

  if (!orgId) return <EmptyState title={tShell("noOrganization")} description={t("subtitle")} />;
  if (!loadingModules && !plannerOn) {
    return (
      <div className="space-y-5 animate-fade-in-up">
        <PageHeader title={t("title")} description={t("subtitle")} icon={<CalendarDays className="h-5 w-5" />} />
        <EmptyState
          title={t("moduleOffTitle")}
          description={t("moduleOffBody")}
          action={<Button onClick={() => router.push(routes.settingsModules)}>{t("moduleOffAction")}</Button>}
        />
      </div>
    );
  }

  const refOf = (arg: { event: { extendedProps: Record<string, unknown> } }) => arg.event.extendedProps.ref as CalRef;

  function onSelect(arg: DateSelectArg) {
    const s = splitFc(arg.startStr);
    if (refreshed && arg.allDay && view === "dayGridMonth" && splitFc(arg.endStr).date === addDays(s.date, 1)) {
      // One day clicked: show it in the panel; dragging over several days still creates an event.
      setSelectedDay(s.date);
      arg.view.calendar.unselect();
      return;
    }
    const e = splitFc(arg.endStr);
    const endDate = arg.allDay ? new Date(new Date(`${e.date}T00:00:00`).getTime() - 86_400_000) : null;
    const end = endDate
      ? `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`
      : e.date;
    setEventDialog({
      open: true,
      defaults: {
        calendarId: defaultCalendar,
        allDay: arg.allDay,
        startDate: s.date,
        endDate: end,
        startTime: s.time || "09:00",
        endTime: e.time || "10:00",
      },
    });
    arg.view.calendar.unselect();
  }

  async function onClick(arg: EventClickArg) {
    const ref = refOf(arg);
    if (ref.source === "finance") {
      router.push(routes.budgetDetail(ref.item.budgetId));
      return;
    }
    const it = ref.item;
    try {
      if (it.kind === "event") {
        const event = await calendarService.getEvent(it.id);
        setEventDialog({ open: true, event, occurrence: it });
      } else if (it.kind === "task") {
        setTask(await taskService.get(it.id));
      } else {
        router.push(`${routes.dates}?focus=${it.id}`);
      }
    } catch {
      toast.error(t("loadError"));
    }
  }

  async function onMove(
    arg: { event: { extendedProps: Record<string, unknown>; startStr: string; endStr: string; allDay: boolean }; revert: () => void },
  ) {
    const ref = refOf(arg);
    if (ref.source !== "agenda") return arg.revert();
    const it = ref.item;
    const { startStr, endStr, allDay } = arg.event;
    try {
      if (it.kind === "task") {
        const current = await taskService.get(it.id);
        const s = splitFc(startStr);
        await saveTask.mutateAsync({ id: it.id, input: inputOf(current, { due_date: s.date, due_time: allDay ? "" : s.time }) });
        toast.success(t("moved"));
        return;
      }
      if (it.kind !== "event") return arg.revert();
      const event = await calendarService.getEvent(it.id);
      if (it.repeating) {
        setPendingMove({ revert: arg.revert, event, item: it, start: startStr, end: endStr, allDay });
        return;
      }
      await saveEvent.mutateAsync({ id: it.id, input: movedInput(event, it, startStr, endStr, allDay, false) });
      toast.success(t("moved"));
    } catch {
      arg.revert();
      toast.error(t("moveError"));
    }
  }

  function applyPendingMove(scope: EventScope) {
    const m = pendingMove;
    if (!m) return;
    setPendingMove(null);
    saveEvent.mutate(
      {
        id: m.event.id,
        input: movedInput(m.event, m.item, m.start, m.end, m.allDay, scope === "all"),
        scope,
        occurrenceDate: m.item.occurrence_date,
      },
      {
        onSuccess: () => toast.success(t("moved")),
        onError: () => {
          m.revert();
          toast.error(t("moveError"));
        },
      },
    );
  }

  const toggle = <T,>(set: Set<T>, v: T) => {
    const next = new Set(set);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    return next;
  };

  /** "Âm lịch từ 23 tháng Mười đến 23 tháng Mười Một, năm Bính Ngọ" for the month on screen. */
  function lunarSpan(from: string, to: string): string {
    if (!from || !to) return "";
    // The month view shows days of the neighbouring months too; take the month in the middle.
    const mid = new Date((Date.parse(from) + Date.parse(to)) / 2);
    const first = `${mid.getFullYear()}-${String(mid.getMonth() + 1).padStart(2, "0")}-01`;
    const last = addDays(addMonths(first, 1), -1);
    const a = toLunar(first);
    const b = toLunar(last);
    if (!a || !b) return "";
    const fmt = (l: NonNullable<typeof a>) =>
      locale === "vi" ? t("lunarDay", { day: lunarDayVi(l.day), month: lunarMonthNameVi(l) }) : `${l.day}/${l.month}`;
    return t("lunarSpan", { from: fmt(a), to: fmt(b), year: canChi(b.year) });
  }

  const financeTotal = finance.reduce((sum, f) => sum + (f.type === "income" ? f.amount : -f.amount), 0);

  return (
    <div className="space-y-4 animate-fade-in-up">
      <PageHeader
        title={t("title")}
        description={refreshed ? lunarSpan(range.from, range.to) || t("subtitle") : t("subtitle")}
        icon={<CalendarDays className="h-5 w-5" />}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIcsOpen(true)}>
              <Link2 className="mr-1 h-4 w-4" />
              {t("sync")}
            </Button>
            <Button onClick={() => setEventDialog({ open: true, defaults: { calendarId: defaultCalendar } })}>
              <Plus className="mr-1 h-4 w-4" />
              {t("add")}
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => apiRef.current?.today()}>
            {t("today")}
          </Button>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="prev" onClick={() => apiRef.current?.prev()}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="next" onClick={() => apiRef.current?.next()}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 className="text-base font-semibold capitalize text-foreground">{range.title}</h2>
        </div>
        <SegmentedControl
          value={view}
          onChange={(v) => {
            setView(v as CalendarViewName);
            apiRef.current?.changeView(v as CalendarViewName);
          }}
          options={(["dayGridMonth", "timeGridWeek", "timeGridDay", "listMonth"] as const).map((v) => ({ value: v, label: t(`views.${v}`) }))}
        />
      </div>

      <div className={cn("grid gap-4", refreshed ? "lg:grid-cols-[minmax(0,1fr)_17rem]" : "lg:grid-cols-[12rem_minmax(0,1fr)]")}>
        <aside className={cn("space-y-4 text-sm", refreshed && "lg:order-last")}>
          {refreshed ? (
            <DayPanel
              ymd={selectedDay}
              lines={dayAgenda(items, finance, selectedDay, layers, hidden)}
              money={(v, c) => formatCurrency(v, c, fmtLocale)}
              onAdd={() =>
                setEventDialog({
                  open: true,
                  defaults: { calendarId: defaultCalendar, allDay: true, startDate: selectedDay, endDate: selectedDay },
                })
              }
            />
          ) : null}
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("layers")}</p>
            <div className="flex flex-wrap gap-1.5 lg:block lg:space-y-1">
              {LAYERS.map((l) => (
                <label key={l} className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={layers.has(l)} onChange={() => setLayers((s) => toggle(s, l))} />
                  {t(`layer.${l}`)}
                </label>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("calendars")}</p>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                aria-label={t("newCalendar")}
                onClick={() => setCalendarDialog({ open: true, calendar: null })}
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5 lg:block lg:space-y-1">
              {calendars.map((c) => (
                <label key={c.id} className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={!hidden.has(c.id)} onChange={() => setHidden((s) => toggle(s, c.id))} />
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color || "hsl(var(--module-planner))" }} />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground"
                    aria-label={`${t("calendarForm.editTitle")}: ${c.name}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setCalendarDialog({ open: true, calendar: c });
                    }}
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                </label>
              ))}
            </div>
          </div>
          {layers.has("finance") && finance.length ? (
            <p className={cn("text-xs", financeTotal < 0 ? "text-muted-foreground" : "text-good")}>
              {t("layer.finance")}: {formatCurrency(financeTotal, "VND", fmtLocale)}
            </p>
          ) : null}
        </aside>
        <section className="surface-panel min-w-0 rounded-2xl p-2 sm:p-3">
          {isError ? <p className="p-3 text-sm text-destructive">{t("loadError")}</p> : null}
          <CalendarView
            events={fcEvents}
            locale={locale}
            view={view}
            apiRef={apiRef}
            onRange={(from, to, title) => setRange((r) => (r.from === from && r.to === to && r.title === title ? r : { from, to, title }))}
            onSelect={onSelect}
            onClick={onClick}
            onDrop={(arg: EventDropArg) => void onMove(arg)}
            onResize={(arg: EventResizeDoneArg) => void onMove(arg)}
          />
        </section>
      </div>

      <EventDialog
        open={eventDialog.open}
        orgId={orgId}
        event={eventDialog.event}
        occurrence={eventDialog.occurrence}
        defaults={eventDialog.defaults}
        onClose={() => setEventDialog({ open: false })}
      />
      <TaskDialog open={Boolean(task)} orgId={orgId} task={task} onClose={() => setTask(null)} />
      <IcsDialog open={icsOpen} orgId={orgId} onClose={() => setIcsOpen(false)} />
      <CalendarDialog
        open={calendarDialog.open}
        orgId={orgId}
        calendar={calendarDialog.calendar}
        onClose={() => setCalendarDialog({ open: false })}
      />
      <ScopeDialog
        open={Boolean(pendingMove)}
        onPick={applyPendingMove}
        onCancel={() => {
          pendingMove?.revert();
          setPendingMove(null);
        }}
      />
    </div>
  );
}

/** The selected day with its lunar date and everything on it (ADR-0006, canvas "Lịch"). */
function DayPanel({
  ymd,
  lines,
  money,
  onAdd,
}: {
  ymd: string;
  lines: ReturnType<typeof dayAgenda>;
  money: (v: number, currency: string) => string;
  onAdd: () => void;
}) {
  const t = useTranslations("planner.calendar");
  const locale = useLocale();
  const lunar = toLunar(ymd);
  const title = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { weekday: "long", day: "numeric", month: "numeric" }).format(
    new Date(`${ymd}T00:00:00`),
  );
  return (
    <section aria-live="polite" aria-labelledby="cal-day" className="surface-panel ui-card space-y-3 rounded-2xl p-4">
      <div>
        <h2 id="cal-day" className="text-base font-semibold capitalize text-foreground">{title}</h2>
        {lunar ? (
          <p className="text-sm text-primary">
            {locale === "vi" ? t("lunarDay", { day: lunarDayVi(lunar.day), month: lunarMonthNameVi(lunar) }) : `${lunar.day}/${lunar.month}`}
            {" · "}
            {t("lunarYear", { name: canChi(lunar.year) })}
          </p>
        ) : null}
      </div>
      {lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("dayEmpty")}</p>
      ) : (
        <ul className="space-y-2" data-testid="cal-day-lines">
          {lines.map((l) => (
            <li key={l.key} className="flex items-baseline gap-2">
              <span className="font-num w-16 shrink-0 whitespace-nowrap text-xs text-muted-foreground">{l.when || t("allDay")}</span>
              <span className={cn("min-w-0 flex-1", l.done && "text-muted-foreground line-through")}>
                {l.title}
                <span className="block text-xs text-muted-foreground">
                  {t(`layer.${l.layer}`)}
                  {l.amount !== undefined && l.currency ? ` · ${l.type === "income" ? "+" : "−"}${money(l.amount, l.currency)}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Button size="sm" variant="outline" className="w-full" onClick={onAdd}>
        <Plus className="mr-1 h-4 w-4" />
        {t("addOnDay")}
      </Button>
    </section>
  );
}
