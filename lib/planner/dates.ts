import {
  CalendarDays,
  Cake,
  CreditCard,
  FileSignature,
  FileWarning,
  Flower2,
  Globe,
  Heart,
  PartyPopper,
  PiggyBank,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import { leapMonth, lunarMonthDays, toLunar, toSolar } from "@/lib/lunar";
import type { DateKind, ImportantDate, ImportantDateInput } from "@/services/planner-service";

export const KIND_ICON: Record<DateKind, LucideIcon> = {
  birthday: Cake,
  death_anniversary: Flower2,
  anniversary: Heart,
  holiday: PartyPopper,
  document_expiry: FileWarning,
  contract: FileSignature,
  warranty: ShieldCheck,
  payment: CreditCard,
  maturity: PiggyBank,
  domain: Globe,
  other: CalendarDays,
};

/** Kinds that usually follow the lunar calendar in Vietnam: the form starts on "Âm lịch". */
export const LUNAR_FIRST_KINDS: DateKind[] = ["death_anniversary"];
/** Kinds that are usually one-off (expiry dates): the form starts on "Một lần". */
export const ONE_OFF_KINDS: DateKind[] = ["document_expiry", "contract", "warranty", "payment", "maturity", "domain"];

export const REMINDER_CHOICES = [30, 7, 3, 1, 0] as const;

export interface DateFormState {
  title: string;
  kind: DateKind;
  calendar: "solar" | "lunar";
  solarDate: string;
  lunarDay: string;
  lunarMonth: string;
  lunarYear: string;
  lunarLeap: boolean;
  repeat: "none" | "yearly";
  includeLeap: boolean;
  reminders: number[];
  note: string;
  contactId: string;
}

export function emptyForm(kind: DateKind = "birthday"): DateFormState {
  return {
    title: "",
    kind,
    calendar: LUNAR_FIRST_KINDS.includes(kind) ? "lunar" : "solar",
    solarDate: "",
    lunarDay: "",
    lunarMonth: "",
    lunarYear: "",
    lunarLeap: false,
    repeat: ONE_OFF_KINDS.includes(kind) ? "none" : "yearly",
    includeLeap: false,
    reminders: [7, 0],
    note: "",
    contactId: "",
  };
}

export function formFromDate(d: ImportantDate): DateFormState {
  return {
    title: d.title,
    kind: d.kind,
    calendar: d.calendar,
    solarDate: d.calendar === "solar" ? d.solar_date : "",
    lunarDay: d.lunar ? String(d.lunar.day) : "",
    lunarMonth: d.lunar ? String(d.lunar.month) : "",
    lunarYear: d.lunar && d.lunar.year ? String(d.lunar.year) : "",
    lunarLeap: Boolean(d.lunar?.is_leap),
    repeat: d.repeat,
    includeLeap: d.leap_policy === "include_leap",
    reminders: [...d.remind_days_before],
    note: d.note,
    contactId: d.contact_id,
  };
}

export type FormError = "title" | "solarDate" | "lunarDayMonth" | "lunarYearNeeded" | "lunarNotExist";

/** Builds the API input, or the first problem to show. Mirrors the service's checks. */
export function toInput(f: DateFormState): { input: ImportantDateInput } | { error: FormError } {
  if (!f.title.trim()) return { error: "title" };
  const base = {
    title: f.title.trim(),
    kind: f.kind,
    calendar: f.calendar,
    repeat: f.repeat,
    note: f.note.trim(),
    contact_id: f.contactId,
    remind_days_before: [...f.reminders].sort((a, b) => b - a),
  };
  if (f.calendar === "solar") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.solarDate)) return { error: "solarDate" };
    return { input: { ...base, solar_date: f.solarDate, leap_policy: "normal" } };
  }
  const day = Number(f.lunarDay);
  const month = Number(f.lunarMonth);
  const year = f.lunarYear.trim() ? Number(f.lunarYear) : 0;
  if (!(day >= 1 && day <= 30) || !(month >= 1 && month <= 12) || !Number.isInteger(year)) {
    return { error: "lunarDayMonth" };
  }
  if (!year && f.repeat === "none") return { error: "lunarYearNeeded" };
  if (year && !toSolar({ year, month, day, isLeap: f.lunarLeap })) return { error: "lunarNotExist" };
  return {
    input: {
      ...base,
      lunar: { year, month, day, is_leap: f.lunarLeap },
      leap_policy: f.includeLeap && !f.lunarLeap ? "include_leap" : "normal",
    },
  };
}

/**
 * Solar day of a lunar day in lunar year `year` with the service's rules (ADR-0004 §5): day 30 of
 * a 29-day month → 29; a leap-month date uses the leap month when the year has it.
 */
export function lunarDayInYear(year: number, month: number, day: number, isLeap: boolean): string | null {
  const leap = isLeap && leapMonth(year) === month;
  const days = lunarMonthDays(year, month, leap);
  if (!days) return null;
  return toSolar({ year, month, day: Math.min(day, days), isLeap: leap });
}

/** Next solar day (on or after `today`) of a yearly lunar date — for the form preview. */
export function nextLunarOccurrence(month: number, day: number, isLeap: boolean, today: string): string | null {
  const ly = toLunar(today)?.year;
  if (!ly) return null;
  for (const y of [ly - 1, ly, ly + 1]) {
    const d = lunarDayInYear(y, month, day, isLeap);
    if (d && d >= today) return d;
  }
  return null;
}

export type Bucket = "soon" | "later" | "past";

/** Splits dates for the list: next 30 days, later (by month), past one-off dates. */
export function bucketOf(d: ImportantDate): Bucket {
  if (!d.next) return "past";
  return d.next.days_until <= 30 ? "soon" : "later";
}

/** "2027-01" for grouping the "later" bucket by month. */
export function monthKey(d: ImportantDate): string {
  return d.next ? d.next.date.slice(0, 7) : "";
}
