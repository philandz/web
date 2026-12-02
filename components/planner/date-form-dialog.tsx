"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { RelatedNotes } from "@/components/notes/related-notes";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectNative } from "@/components/ui/select";
import { formatDmy, todayYmd } from "@/lib/date/calendar";
import { formatLunar, leapMonth, toLunar, toSolar } from "@/lib/lunar";
import {
  emptyForm,
  formFromDate,
  LUNAR_FIRST_KINDS,
  nextLunarOccurrence,
  ONE_OFF_KINDS,
  REMINDER_CHOICES,
  toInput,
  type DateFormState,
  type FormError,
} from "@/lib/planner/dates";
import { cn } from "@/lib/utils";
import { useContactsQuery, useCreateContactMutation, useSaveDateMutation } from "@/modules/planner/hooks";
import { DATE_KINDS, type DateKind, type ImportantDate } from "@/services/planner-service";

const NEW_CONTACT = "__new__";

/** Create or edit an important date (Life OS M2.6). */
export function DateFormDialog({
  open,
  orgId,
  date,
  onClose,
}: {
  open: boolean;
  orgId: string;
  /** Edit this date; absent = create. */
  date?: ImportantDate | null;
  onClose: () => void;
}) {
  const t = useTranslations("planner.form");
  const tDates = useTranslations("planner.dates");
  const toast = useToast();
  const save = useSaveDateMutation(orgId);
  const { data: contacts = [] } = useContactsQuery(orgId, open);
  const createContact = useCreateContactMutation(orgId);

  const [f, setF] = useState<DateFormState>(() => (date ? formFromDate(date) : emptyForm()));
  const [error, setError] = useState<FormError | null>(null);
  const [newContact, setNewContact] = useState({ name: "", relation: "" });

  useEffect(() => {
    if (open) {
      setF(date ? formFromDate(date) : emptyForm());
      setError(null);
      setNewContact({ name: "", relation: "" });
    }
  }, [open, date]);

  const set = (patch: Partial<DateFormState>) => {
    setF((prev) => ({ ...prev, ...patch }));
    setError(null);
  };

  // A new date follows its kind's usual calendar and repeat until the user picks otherwise.
  const pickKind = (kind: DateKind) => {
    if (date) return set({ kind });
    set({
      kind,
      calendar: LUNAR_FIRST_KINDS.includes(kind) ? "lunar" : f.calendar,
      repeat: ONE_OFF_KINDS.includes(kind) ? "none" : "yearly",
    });
  };

  const leapLabel = tDates("leap");
  const preview = useMemo(() => {
    if (f.calendar === "solar") {
      const l = f.solarDate ? toLunar(f.solarDate) : null;
      return l ? t("previewLunar", { date: formatLunar(l, { year: true, leapLabel }) }) : null;
    }
    const day = Number(f.lunarDay);
    const month = Number(f.lunarMonth);
    if (!day || !month) return null;
    if (f.lunarYear) {
      const solar = toSolar({ year: Number(f.lunarYear), month, day, isLeap: f.lunarLeap });
      return solar ? t("previewSolar", { date: formatDmy(solar) }) : null;
    }
    const next = nextLunarOccurrence(month, day, f.lunarLeap, todayYmd());
    return next ? t("previewNext", { date: formatDmy(next) }) : null;
  }, [f, t, leapLabel]);

  const yearHasLeap = f.lunarYear ? leapMonth(Number(f.lunarYear)) === Number(f.lunarMonth) : true;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const built = toInput({ ...f, contactId: f.contactId === NEW_CONTACT ? "" : f.contactId });
    if ("error" in built) {
      setError(built.error);
      return;
    }
    save.mutate(
      { id: date?.id, input: built.input },
      {
        onSuccess: () => {
          toast.success(t("saved"));
          onClose();
        },
        onError: () => toast.error(t("saveError")),
      },
    );
  }

  function addContact() {
    if (!newContact.name.trim()) return;
    createContact.mutate(
      { name: newContact.name.trim(), relation: newContact.relation.trim() },
      {
        onSuccess: (c) => {
          set({ contactId: c.id });
          setNewContact({ name: "", relation: "" });
        },
        onError: () => toast.error(t("saveError")),
      },
    );
  }

  const dayOptions = Array.from({ length: 30 }, (_, i) => String(i + 1));
  const monthOptions = Array.from({ length: 12 }, (_, i) => String(i + 1));

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{date ? t("editTitle") : t("createTitle")}</DialogTitle>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4 py-1" noValidate>
          <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
            <div className="space-y-1.5">
              <Label htmlFor="date-title">{t("title")}</Label>
              <Input
                id="date-title"
                value={f.title}
                maxLength={200}
                placeholder={t("titlePlaceholder")}
                onChange={(e) => set({ title: e.target.value })}
                aria-invalid={error === "title"}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("kind")}</Label>
              <SelectNative value={f.kind} onValueChange={(v) => pickKind(v as DateKind)} aria-label={t("kind")}>
                {DATE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {tDates(`kinds.${k}`)}
                  </option>
                ))}
              </SelectNative>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("calendar")}</Label>
              <SegmentedControl
                value={f.calendar}
                onChange={(v) => set({ calendar: v as DateFormState["calendar"] })}
                options={[
                  { value: "solar", label: t("solar") },
                  { value: "lunar", label: t("lunar") },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("repeat")}</Label>
              <SegmentedControl
                value={f.repeat}
                onChange={(v) => set({ repeat: v as DateFormState["repeat"] })}
                options={[
                  { value: "yearly", label: tDates("yearly") },
                  { value: "none", label: tDates("oneOff") },
                ]}
              />
            </div>
          </div>

          {f.calendar === "solar" ? (
            <div className="space-y-1.5">
              <Label htmlFor="date-solar">{t("solarDate")}</Label>
              <DatePicker
                id="date-solar"
                value={f.solarDate}
                onChange={(v) => set({ solarDate: v })}
                min="1900-01-31"
                max="2199-12-31"
                hideShortcuts
                lunar
                aria-invalid={error === "solarDate"}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label>{t("lunarDay")}</Label>
                  <SelectNative value={f.lunarDay} onValueChange={(v) => set({ lunarDay: v })} placeholder="—" aria-label={t("lunarDay")}>
                    {dayOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label>{t("lunarMonth")}</Label>
                  <SelectNative value={f.lunarMonth} onValueChange={(v) => set({ lunarMonth: v })} placeholder="—" aria-label={t("lunarMonth")}>
                    {monthOptions.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="date-lunar-year">{t("lunarYear")}</Label>
                  <Input
                    id="date-lunar-year"
                    inputMode="numeric"
                    value={f.lunarYear}
                    maxLength={4}
                    placeholder="—"
                    onChange={(e) => set({ lunarYear: e.target.value.replace(/\D/g, "") })}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{t("lunarYearHint")}</p>
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={f.lunarLeap}
                  onChange={(e) => set({ lunarLeap: e.target.checked, includeLeap: false })}
                  disabled={Boolean(f.lunarYear) && !yearHasLeap}
                />
                {t("lunarLeap")}
              </label>
              {!f.lunarLeap && f.repeat === "yearly" ? (
                <label className="flex items-start gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={f.includeLeap}
                    onChange={(e) => set({ includeLeap: e.target.checked })}
                  />
                  {t("includeLeap")}
                </label>
              ) : null}
            </div>
          )}

          {preview ? <p className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground">{preview}</p> : null}

          <div className="space-y-1.5">
            <Label>{t("reminders")}</Label>
            <div className="flex flex-wrap gap-2">
              {REMINDER_CHOICES.map((days) => {
                const on = f.reminders.includes(days);
                return (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      set({ reminders: on ? f.reminders.filter((x) => x !== days) : [...f.reminders, days] })
                    }
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition",
                      on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {days === 0 ? t("reminderSameDay") : t("reminderDays", { days })}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">{t("remindersHint")}</p>
          </div>

          <div className="space-y-1.5">
            <Label>{t("contact")}</Label>
            <SelectNative
              value={f.contactId}
              onValueChange={(v) => set({ contactId: v })}
              aria-label={t("contact")}
            >
              <option value="">{t("noContact")}</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.relation ? `${c.name} · ${c.relation}` : c.name}
                </option>
              ))}
              <option value={NEW_CONTACT}>{t("newContact")}</option>
            </SelectNative>
            {f.contactId === NEW_CONTACT ? (
              <div className="flex flex-wrap gap-2">
                <Input
                  className="min-w-0 flex-1"
                  value={newContact.name}
                  placeholder={t("newContactName")}
                  maxLength={120}
                  onChange={(e) => setNewContact((c) => ({ ...c, name: e.target.value }))}
                />
                <Input
                  className="min-w-0 flex-1"
                  value={newContact.relation}
                  placeholder={t("newContactRelation")}
                  maxLength={60}
                  onChange={(e) => setNewContact((c) => ({ ...c, relation: e.target.value }))}
                />
                <Button type="button" size="sm" variant="outline" onClick={addContact} disabled={createContact.isPending}>
                  {t("addContact")}
                </Button>
              </div>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="date-note">{t("note")}</Label>
            <textarea
              id="date-note"
              value={f.note}
              maxLength={2000}
              rows={2}
              onChange={(e) => set({ note: e.target.value })}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>

          {error ? <p className="text-sm text-destructive">{t(`errors.${error}`)}</p> : null}

          {date?.id ? <RelatedNotes orgId={orgId} kind="date" refId={date.id} title={date.title} /> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
