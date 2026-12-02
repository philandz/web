"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import {
  emptyEventForm,
  eventForm,
  toEventInput,
  type EventFormError,
  type EventFormState,
} from "@/lib/planner/calendar";
import { REPEAT_PRESETS } from "@/lib/planner/tasks";
import { useCalendarsQuery, useDeleteEventMutation, useSaveEventMutation } from "@/modules/planner/hooks";
import type { AgendaItem, CalendarEvent, EventScope } from "@/services/planner-service";

/** Asks which occurrences a change applies to (repeating events only). */
export function ScopeDialog({
  open,
  onPick,
  onCancel,
}: {
  open: boolean;
  onPick: (scope: EventScope) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("planner.calendar.scope");
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-2 py-1">
          {(["this", "following", "all"] as const).map((s) => (
            <Button key={s} variant={s === "this" ? "default" : "outline"} onClick={() => onPick(s)}>
              {t(s)}
            </Button>
          ))}
          <Button variant="ghost" onClick={onCancel}>
            {t("cancel")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Create an event, or edit one: a single event, or an occurrence of a series (`occurrence`); the
 * scope is asked on save/delete for series.
 */
export function EventDialog({
  open,
  orgId,
  event,
  occurrence,
  defaults,
  onClose,
}: {
  open: boolean;
  orgId: string;
  event?: CalendarEvent | null;
  occurrence?: AgendaItem | null;
  defaults?: Partial<EventFormState>;
  onClose: () => void;
}) {
  const t = useTranslations("planner.calendar.event");
  const toast = useToast();
  const { data: calendars = [] } = useCalendarsQuery(orgId, open);
  const save = useSaveEventMutation(orgId);
  const remove = useDeleteEventMutation();
  const [f, setF] = useState<EventFormState>(() => emptyEventForm(defaults));
  const [error, setError] = useState<EventFormError | null>(null);
  const [pending, setPending] = useState<"save" | "delete" | null>(null);
  const repeating = Boolean(event?.repeat);

  useEffect(() => {
    if (!open) return;
    setF(event ? eventForm(event, occurrence ?? undefined) : emptyEventForm(defaults));
    setError(null);
    setPending(null);
    // defaults is a fresh object each render; reset when the dialog opens or the event changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event, occurrence]);

  const set = (patch: Partial<EventFormState>) => {
    setF((p) => ({ ...p, ...patch }));
    setError(null);
  };

  function doSave(scope: EventScope) {
    const built = toEventInput(f);
    if ("error" in built) {
      setError(built.error);
      setPending(null);
      return;
    }
    // "All occurrences" from an occurrence: keep the series' own first dates.
    const input =
      event && repeating && scope === "all" && occurrence
        ? { ...built.input, start_date: event.start_date, end_date: event.end_date }
        : built.input;
    save.mutate(
      { id: event?.id, input, scope, occurrenceDate: occurrence?.occurrence_date ?? "" },
      {
        onSuccess: () => {
          toast.success(t("saved"));
          onClose();
        },
        onError: () => toast.error(t("saveError")),
        onSettled: () => setPending(null),
      },
    );
  }

  function doDelete(scope: EventScope) {
    if (!event) return;
    remove.mutate(
      { id: event.id, scope, occurrenceDate: occurrence?.occurrence_date ?? "" },
      {
        onSuccess: () => {
          toast.success(t("deleted"));
          onClose();
        },
        onError: () => toast.error(t("deleteError")),
        onSettled: () => setPending(null),
      },
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const built = toEventInput(f);
    if ("error" in built) return setError(built.error);
    if (event && repeating && occurrence) setPending("save");
    else doSave("all");
  }

  return (
    <>
      <Dialog open={open && !pending} onOpenChange={(v) => !v && onClose()}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{event ? t("editTitle") : t("createTitle")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4 py-1" noValidate>
            {repeating && occurrence ? <p className="text-xs text-muted-foreground">{t("occurrenceHint")}</p> : null}
            <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
              <div className="space-y-1.5">
                <Label htmlFor="event-title">{t("title")}</Label>
                <Input id="event-title" value={f.title} maxLength={300} onChange={(e) => set({ title: e.target.value })} autoFocus />
              </div>
              <div className="space-y-1.5">
                <Label>{t("calendar")}</Label>
                <SelectNative value={f.calendarId} onValueChange={(v) => set({ calendarId: v })} aria-label={t("calendar")}>
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </SelectNative>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={f.allDay} onChange={(e) => set({ allDay: e.target.checked })} />
              {t("allDay")}
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="event-start">{t("start")}</Label>
                <DatePicker id="event-start" value={f.startDate} onChange={(v) => set({ startDate: v, endDate: f.endDate && f.endDate < v ? v : f.endDate })} lunar hideShortcuts />
                {!f.allDay ? (
                  <Input type="time" aria-label={`${t("start")} time`} value={f.startTime} onChange={(e) => set({ startTime: e.target.value })} />
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="event-end">{t("end")}</Label>
                <DatePicker id="event-end" value={f.endDate || f.startDate} min={f.startDate} onChange={(v) => set({ endDate: v })} lunar hideShortcuts />
                {!f.allDay ? (
                  <Input type="time" aria-label={`${t("end")} time`} value={f.endTime} onChange={(e) => set({ endTime: e.target.value })} />
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>{t("repeat")}</Label>
              <div className="flex flex-wrap items-center gap-2">
                <SelectNative className="w-44" value={f.repeatFreq} onValueChange={(v) => set({ repeatFreq: v })} aria-label={t("repeat")}>
                  {REPEAT_PRESETS.map((r) => (
                    <option key={r || "none"} value={r}>
                      {r ? t(`repeatFreq.${r}`) : t("repeatNone")}
                    </option>
                  ))}
                </SelectNative>
                {f.repeatFreq ? (
                  <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    {t("repeatEvery")}
                    <Input type="number" min={1} max={999} className="h-9 w-20" value={f.repeatInterval} onChange={(e) => set({ repeatInterval: Number(e.target.value) || 1 })} />
                  </label>
                ) : null}
              </div>
              {f.repeatFreq ? (
                <div className="space-y-1">
                  <Label htmlFor="event-until" className="text-xs text-muted-foreground">
                    {t("repeatUntil")}
                  </Label>
                  <DatePicker id="event-until" value={f.repeatUntil} min={f.startDate} onChange={(v) => set({ repeatUntil: v })} />
                </div>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="event-location">{t("location")}</Label>
              <Input id="event-location" value={f.location} maxLength={300} onChange={(e) => set({ location: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-note">{t("note")}</Label>
              <textarea
                id="event-note"
                rows={2}
                maxLength={5000}
                value={f.note}
                onChange={(e) => set({ note: e.target.value })}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            {error ? <p className="text-sm text-destructive">{t(`errors.${error}`)}</p> : null}

            <DialogFooter className="gap-2 sm:justify-between">
              {event ? (
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive"
                  onClick={() => (repeating && occurrence ? setPending("delete") : doDelete("all"))}
                >
                  {t("delete")}
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={onClose}>
                  {t("cancel")}
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {t("save")}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ScopeDialog
        open={open && pending !== null}
        onCancel={() => setPending(null)}
        onPick={(scope) => (pending === "delete" ? doDelete(scope) : doSave(scope))}
      />
    </>
  );
}
