"use client";

import { useTranslations } from "next-intl";

import { fromYmd, todayYmd } from "@/lib/date/calendar";
import { useFormatLocale } from "@/lib/format";
import { formatLunar, toLunar } from "@/lib/lunar";
import { cn } from "@/lib/utils";
import { canChi, lunarDayVi, lunarMonthNameVi, nextNewMoon } from "@/lib/lunar/names";

/**
 * The day sheet of the refreshed home (ADR-0006, canvas "Trang chủ"): a calendar-pad page
 * with the solar day large, the weekday, and the lunar date in the theme's primary colour.
 */
export function DaySheet({ ymd = todayYmd(), compact = false, className }: { ymd?: string; compact?: boolean; className?: string }) {
  const t = useTranslations("dashboard.home.day");
  const locale = useFormatLocale();
  const tag = locale === "vi" ? "vi-VN" : "en-US";
  const date = fromYmd(ymd) ?? new Date();
  const lunar = toLunar(ymd);
  const next = nextNewMoon(ymd);
  const month = new Intl.DateTimeFormat(tag, { month: "long" }).format(date);
  const weekday = new Intl.DateTimeFormat(tag, { weekday: "long" }).format(date);
  const short = (d: Date) => new Intl.DateTimeFormat(tag, { weekday: "long", day: "numeric", month: "numeric" }).format(d);

  const lunarText = lunar
    ? locale === "vi"
      ? t("lunarDate", { day: lunarDayVi(lunar.day), month: lunarMonthNameVi(lunar) })
      : formatLunar(lunar, { leapLabel: t("leap") })
    : "";

  if (compact) {
    // Phone (canvas "Điện thoại, trang chủ"): the day number beside one line each of weekday and lunar date.
    return (
      <section aria-label={t("label")} className={cn("surface-panel ui-card flex items-center gap-4 rounded-2xl px-4 py-3", className)}>
        <span className="font-num text-5xl font-bold leading-none tracking-tight text-foreground">{date.getDate()}</span>
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-semibold capitalize text-foreground">
            {weekday}, {month}
          </span>
          {lunar ? (
            <span className="text-sm text-primary">
              {lunarText}
              {locale === "vi" ? " âm" : ""}
            </span>
          ) : null}
        </span>
      </section>
    );
  }

  return (
    <section aria-label={t("label")} className={cn("surface-panel ui-card flex flex-col gap-3 rounded-2xl p-5", className)}>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium capitalize text-foreground">{month}</span>
        <span className="font-num text-muted-foreground">{date.getFullYear()}</span>
      </div>
      <div className="flex flex-col">
        <span className="font-num text-7xl font-bold leading-none tracking-tight text-foreground">{date.getDate()}</span>
        <span className="mt-1 text-base font-semibold capitalize text-foreground">{weekday}</span>
      </div>
      {lunar ? (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border pt-3">
          <span className="flex items-baseline gap-2">
            <span className="text-xs text-muted-foreground">{t("lunar")}</span>
            <span className="text-sm font-semibold text-primary">{lunarText}</span>
          </span>
          <span className="text-xs text-muted-foreground">{t("lunarYear", { name: canChi(lunar.year) })}</span>
        </div>
      ) : null}
      {next ? (
        <p className="text-sm text-muted-foreground">
          {t.rich("newMoon", {
            month: locale === "vi" ? lunarMonthNameVi(next.lunar) : String(next.lunar.month),
            date: short(fromYmd(next.ymd) ?? date),
            b: (chunks) => <strong className="font-semibold text-foreground">{chunks}</strong>,
          })}
        </p>
      ) : null}
    </section>
  );
}
