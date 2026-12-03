"use client";

import { useLocale, useTranslations } from "next-intl";
import { Coffee, Flame, ListChecks, Sofa, Target, Timer } from "lucide-react";

import { CityCard } from "@/components/focus/city/city-card";
import { addDays, todayYmd } from "@/lib/date/calendar";
import { formatMinutes, mondayOf } from "@/lib/focus/timer";
import { cn } from "@/lib/utils";
import { useFocusStatsQuery, useSessionsQuery } from "@/modules/focus/hooks";
import type { FocusSession } from "@/services/focus-service";

const KIND_ICON = { focus: Target, short_break: Coffee, long_break: Sofa } as const;

/** Today, this week (Monday to Sunday) and what the time went to. */
export function FocusStatsPanel({ orgId }: { orgId: string }) {
  const t = useTranslations("focus.stats");
  const tk = useTranslations("focus.pomodoro.kinds");
  const locale = useLocale();
  const today = todayYmd();
  const from = mondayOf(today);
  const { data: stats } = useFocusStatsQuery(orgId, from, addDays(from, 6));
  const { data: sessions = [] } = useSessionsQuery(orgId, today, today);
  const fm = (m: number) => formatMinutes(m, t("h"), t("m"));
  const days = stats?.days ?? [];
  const todayMin = days.find((d) => d.date === today)?.focus_minutes ?? 0;
  const max = Math.max(30, ...days.map((d) => d.focus_minutes));
  const weekday = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { weekday: "narrow", timeZone: "UTC" });

  return (
    <div className="space-y-5">
      <CityCard orgId={orgId} />
      <section className="surface-panel grid grid-cols-3 gap-3 rounded-2xl p-5">
        <Stat icon={<Timer className="h-4 w-4" />} label={t("today")} value={fm(todayMin)} />
        <Stat icon={<Target className="h-4 w-4" />} label={t("week")} value={fm(stats?.total_minutes ?? 0)} />
        <Stat icon={<Flame className="h-4 w-4" />} label={t("streak")} value={t("days", { count: stats?.streak_days ?? 0 })} />
      </section>

      <section className="surface-panel rounded-2xl p-5">
        <h2 className="mb-3 text-sm font-semibold text-foreground">{t("last7")}</h2>
        {/* Columns stretch to the full height, so each bar's % height has something to be a % of. */}
        <div className="flex h-28 gap-2" role="list">
          {days.map((d) => (
            <div key={d.date} role="listitem" className="flex flex-1 flex-col items-center gap-1" title={`${d.date}: ${fm(d.focus_minutes)}`}>
              <div className="flex min-h-0 w-full flex-1 items-end">
                <div
                  className={cn("w-full rounded-md", d.focus_minutes ? "" : "bg-muted", d.date > today && "opacity-40")}
                  style={{
                    height: `${Math.max(4, (d.focus_minutes / max) * 100)}%`,
                    background: d.focus_minutes ? `hsl(var(--module-focus) / ${d.date === today ? 1 : 0.55})` : undefined,
                  }}
                />
              </div>
              <span className={cn("text-[11px]", d.date === today ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {weekday.format(new Date(`${d.date}T00:00:00Z`))}
              </span>
            </div>
          ))}
        </div>
      </section>

      {stats?.top.length ? (
        <section className="surface-panel rounded-2xl p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
            <ListChecks className="h-4 w-4" />
            {t("topTasks")}
          </h2>
          <ul className="space-y-2">
            {stats.top.slice(0, 5).map((x) => (
              <li key={x.task_id || x.label} className="flex items-center gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate text-foreground">{x.label || t("untitled")}</span>
                <span className="tabular-nums text-muted-foreground">{fm(x.focus_minutes)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="surface-panel rounded-2xl p-5">
        <h2 className="mb-3 text-sm font-semibold text-foreground">{t("todaySessions")}</h2>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noSessions")}</p>
        ) : (
          <ul className="space-y-1.5">
            {sessions.map((s) => (
              <SessionRow key={s.id} s={s} kindLabel={tk(s.kind)} statusLabel={t(`status.${s.status}`)} fm={fm} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        <span className="truncate">{label}</span>
      </p>
      <p className="mt-1 truncate text-lg font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  );
}

function SessionRow({
  s,
  kindLabel,
  statusLabel,
  fm,
}: {
  s: FocusSession;
  kindLabel: string;
  statusLabel: string;
  fm: (m: number) => string;
}) {
  const Icon = KIND_ICON[s.kind];
  const time = new Date(s.started_at * 1000).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" });
  return (
    <li className={cn("flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm", s.status === "cancelled" && "opacity-60")}>
      <span className="w-11 shrink-0 tabular-nums text-muted-foreground">{time}</span>
      <Icon className="h-4 w-4 shrink-0" style={{ color: s.kind === "focus" ? "hsl(var(--module-focus))" : "hsl(var(--module-finance))" }} />
      <span className="min-w-0 flex-1 truncate text-foreground">{s.label || kindLabel}</span>
      <span className="shrink-0 tabular-nums text-muted-foreground">
        {s.status === "done" ? fm(Math.round(s.elapsed_seconds / 60)) : statusLabel}
      </span>
    </li>
  );
}
