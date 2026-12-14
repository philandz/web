"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { formatDmy, todayYmd } from "@/lib/date/calendar";
import { formatLunar, leapMonth, lunarMonthDays, toLunar, toSolar } from "@/lib/lunar";
import { addDaysUtc, age, daysBetween, isYmd, workingDays } from "@/lib/tools/dates";

import { Field, Stat } from "./ui";

const WEEKDAY = (ymd: string, locale: string) =>
  new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { weekday: "long", timeZone: "UTC" }).format(
    new Date(`${ymd}T00:00:00Z`),
  );

export function LunarTool({ locale }: { locale: string }) {
  const t = useTranslations("tools.f");
  const leapWord = locale === "vi" ? "nhuận" : "leap";
  const [mode, setMode] = useState<"s2l" | "l2s">("s2l");
  const [solar, setSolar] = useState(todayYmd());
  const today = toLunar(todayYmd());
  const [lunar, setLunar] = useState({ day: "1", month: "1", year: String(today?.year ?? 2026), leap: false });

  let result: React.ReactNode = null;
  if (mode === "s2l") {
    const l = isYmd(solar) ? toLunar(solar) : null;
    result = l ? (
      <>
        <Stat label={t("result")} value={formatLunar(l, { year: true, leapLabel: leapWord })} />
        <Stat label={WEEKDAY(solar, locale)} value={t("monthDays", { days: lunarMonthDays(l.year, l.month, l.isLeap) ?? 0 })} />
      </>
    ) : (
      <p className="text-sm text-destructive">{t("outOfRange")}</p>
    );
  } else {
    const ly = Number(lunar.year);
    const d = toSolar({ year: ly, month: Number(lunar.month), day: Number(lunar.day), isLeap: lunar.leap });
    const lm = leapMonth(ly);
    result = (
      <>
        {d ? (
          <Stat label={`${t("result")} · ${WEEKDAY(d, locale)}`} value={formatDmy(d)} />
        ) : (
          <p className="text-sm text-destructive">{t("notExist")}</p>
        )}
        <p className="text-xs text-muted-foreground">
          {lm ? t("leapMonthOfYear", { year: ly, month: lm }) : t("noLeapYear", { year: ly })}
        </p>
      </>
    );
  }

  return (
    <div className="space-y-4">
      <SegmentedControl
        value={mode}
        onChange={(v) => setMode(v as "s2l" | "l2s")}
        options={[
          { value: "s2l", label: t("solarToLunar") },
          { value: "l2s", label: t("lunarToSolar") },
        ]}
      />
      {mode === "s2l" ? (
        <div className="space-y-1.5">
          <Label htmlFor="lunar-solar">{t("solarDate")}</Label>
          <DatePicker id="lunar-solar" value={solar} onChange={setSolar} min="1900-01-31" max="2199-12-17" lunar hideShortcuts />
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <Field id="l-day" label={t("lunarDay")} type="number" min={1} max={30} value={lunar.day} onChange={(e) => setLunar({ ...lunar, day: e.target.value })} />
          <Field id="l-month" label={t("lunarMonth")} type="number" min={1} max={12} value={lunar.month} onChange={(e) => setLunar({ ...lunar, month: e.target.value })} />
          <Field id="l-year" label={t("lunarYear")} type="number" min={1900} max={2199} value={lunar.year} onChange={(e) => setLunar({ ...lunar, year: e.target.value })} />
          <label className="col-span-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={lunar.leap} onChange={(e) => setLunar({ ...lunar, leap: e.target.checked })} />
            {t("leap")}
          </label>
        </div>
      )}
      <div className="space-y-2">{result}</div>
    </div>
  );
}

export function DatesTool({ locale }: { locale: string }) {
  const t = useTranslations("tools.f");
  const today = todayYmd();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(addDaysUtc(today, 30));
  const [add, setAdd] = useState("100");
  const [birth, setBirth] = useState("1990-01-01");
  const ok = isYmd(from) && isYmd(to);
  const plus = Number(add);
  const a = isYmd(birth) && birth <= today ? age(birth, today) : null;
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="d-from">{t("from")}</Label>
            <DatePicker id="d-from" value={from} onChange={setFrom} hideShortcuts />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="d-to">{t("to")}</Label>
            <DatePicker id="d-to" value={to} onChange={setTo} hideShortcuts />
          </div>
        </div>
        {ok ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <Stat label={`${formatDmy(from)} → ${formatDmy(to)}`} value={t("days", { days: daysBetween(from, to) })} />
            <Stat label="" value={t("workingDays", { days: workingDays(from, to) })} />
          </div>
        ) : null}
      </section>
      <section className="space-y-3">
        <Field id="d-add" label={t("add")} type="number" value={add} onChange={(e) => setAdd(e.target.value)} />
        {ok && Number.isFinite(plus) ? (
          <Stat
            label={`${formatDmy(from)} + ${plus}`}
            value={`${formatDmy(addDaysUtc(from, plus))} · ${WEEKDAY(addDaysUtc(from, plus), locale)}`}
          />
        ) : null}
      </section>
      <section className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="d-birth">{t("birth")}</Label>
          <DatePicker id="d-birth" value={birth} onChange={setBirth} max={today} hideShortcuts />
        </div>
        {a ? <Stat label={t("on")} value={t("age", a)} /> : null}
      </section>
    </div>
  );
}
