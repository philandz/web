"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Building2, ChevronLeft, ChevronRight, LayoutGrid, Move, Moon, Sun, Trash2, X } from "lucide-react";

import { BuildingSvg } from "@/components/focus/city/building-svg";
import { CityMap, useCityNight } from "@/components/focus/city/city-map";
import { GROUP_ICON } from "@/components/focus/city/city-pomodoro";
import { ModuleGate } from "@/components/focus/module-gate";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/state/empty-state";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectNative } from "@/components/ui/select";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { useAuthStore } from "@/lib/auth-store";
import { formatDmy, todayYmd } from "@/lib/date/calendar";
import { periodWindow, type CityPeriod } from "@/lib/focus/city/catalog";
import { formatMinutes } from "@/lib/focus/timer";
import { cn } from "@/lib/utils";
import { useCityEnabled, useCityQuery, useClearRuinMutation, useMoveBuildingMutation } from "@/modules/focus/hooks";
import { useOrgMembersQuery } from "@/modules/tenant/hooks";
import type { Building } from "@/services/focus-service";

/** A person's Focus City (Life OS M6b): the map, a period to look back at, building details. */
export default function CityPage() {
  return (
    <div className="animate-fade-in-up space-y-4">
      <ModuleGate>{(orgId) => <CityBody orgId={orgId} />}</ModuleGate>
    </div>
  );
}

const PERIODS: CityPeriod[] = ["day", "week", "month", "year", "all"];

function CityBody({ orgId }: { orgId: string }) {
  const t = useTranslations("focus.city");
  const ts = useTranslations("focus.stats");
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const params = useSearchParams();
  const enabled = useCityEnabled();
  const me = useAuthStore((s) => s.profile?.id ?? "");
  const { data: members = [] } = useOrgMembersQuery(orgId);
  const [owner, setOwner] = useState("");
  const viewing = owner || me;
  const mine = viewing === me;
  const { data: city, isLoading } = useCityQuery(orgId, { userId: owner || undefined }, enabled);
  const move = useMoveBuildingMutation();
  const clear = useClearRuinMutation();

  const [period, setPeriod] = useState<CityPeriod>("all");
  const [step, setStep] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(params.get("b"));
  const [moving, setMoving] = useState<Building | null>(null);
  const [night, setNight] = useCityNight();

  const buildings = useMemo(() => city?.buildings ?? [], [city]);
  const window = periodWindow(period, todayYmd(), step);
  const inPeriod = useMemo(
    () => (window ? buildings.filter((b) => b.date >= window.from && b.date <= window.to) : buildings),
    [buildings, window],
  );
  const highlight = useMemo(() => (window ? new Set(inPeriod.map((b) => b.id)) : undefined), [window, inPeriod]);
  const built = inPeriod.filter((b) => b.tier > 0);
  const minutes = built.reduce((n, b) => n + b.minutes, 0);
  const ruins = inPeriod.length - built.length;
  const selected = buildings.find((b) => b.id === selectedId) ?? null;
  const name = (b: Building) => t(`templates.${b.template_key}`);
  const fm = (m: number) => formatMinutes(m, ts("h"), ts("m"));
  const when = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
  const periodLabel =
    !window ? t("allTime") : window.from === window.to ? formatDmy(window.from) : `${formatDmy(window.from)} – ${formatDmy(window.to)}`;

  if (!enabled) {
    return (
      <EmptyState
        title={t("offTitle")}
        description={t("offBody")}
        action={<Button onClick={() => router.push(routes.pomodoro)}>{t("backToTimer")}</Button>}
      />
    );
  }

  return (
    <>
      <PageHeader
        icon={<Building2 className="h-5 w-5" />}
        title={mine ? t("title") : t("titleOf", { name: members.find((m) => m.userId === viewing)?.displayName ?? "" })}
        description={t("subtitle")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => router.push(routes.pomodoroCollection)}>
              <LayoutGrid className="mr-1 h-4 w-4" />
              {t("collection")}
            </Button>
            <Button variant="outline" onClick={() => router.push(routes.pomodoro)}>
              <ArrowLeft className="mr-1 h-4 w-4" />
              {t("backToTimer")}
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          className="w-full sm:w-auto"
          value={period}
          onChange={(v) => {
            setPeriod(v as CityPeriod);
            setStep(0);
          }}
          options={PERIODS.map((p) => ({ value: p, label: t(`periods.${p}`) }))}
        />
        {window ? (
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label={t("previous")} onClick={() => setStep(step - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-36 text-center text-sm tabular-nums text-foreground">{periodLabel}</span>
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label={t("next")} disabled={step >= 0} onClick={() => setStep(step + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          {members.length > 1 ? (
            <SelectNative value={owner} onValueChange={setOwner} aria-label={t("whose")} className="w-48">
              <option value="">{t("myCity")}</option>
              {members
                .filter((m) => m.userId !== me && m.status === "active")
                .map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.displayName || m.email}
                  </option>
                ))}
            </SelectNative>
          ) : null}
          <Button size="sm" variant="ghost" className="h-9 w-9 p-0" aria-pressed={night} aria-label={night ? t("day") : t("night")} onClick={() => setNight(!night)}>
            {night ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {t("summary", { count: built.length, time: fm(minutes) })}
        {ruins ? ` · ${t("ruins", { count: ruins })}` : ""}
        {buildings.length && !selected ? ` · ${t("pickHint")}` : ""}
      </p>

      {moving ? (
        <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground">
          <Move className="h-4 w-4 text-primary" />
          <span className="flex-1">{t("moveHint", { name: name(moving) })}</span>
          <Button size="sm" variant="ghost" onClick={() => setMoving(null)}>
            {t("cancelMove")}
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      ) : buildings.length === 0 ? (
        <EmptyState
          title={mine ? t("emptyTitle") : t("emptyOther")}
          description={t("emptyBody")}
          action={mine ? <Button onClick={() => router.push(routes.pomodoro)}>{t("startFirst")}</Button> : undefined}
        />
      ) : (
        // The details column only appears once a building is picked; until then the map takes it all.
        <div className={cn("grid gap-4", selected && "lg:grid-cols-[minmax(0,1fr)_18rem]")}>
          <CityMap
            className="h-[62vh] min-h-[360px]"
            buildings={buildings}
            highlight={highlight}
            selectedId={selectedId}
            onSelect={setSelectedId}
            moving={moving}
            night={night}
            labelOf={(b) => `${name(b as Building)}, ${(b as Building).date}`}
            onPlace={(x, y) =>
              moving &&
              move.mutate(
                { id: moving.id, x, y },
                {
                  onSuccess: () => setMoving(null),
                  onError: () => toast.error(t("moveError")),
                },
              )
            }
          />
          {selected ? (
            <aside className="surface-panel h-fit space-y-3 rounded-2xl p-4">
              <>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 font-medium text-foreground">
                      {(() => {
                        const Icon = GROUP_ICON[selected.group_key] ?? Building2;
                        return <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />;
                      })()}
                      <span className="truncate">{name(selected)}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">{when.format(new Date(selected.built_at * 1000))}</p>
                  </div>
                  <button type="button" aria-label={t("close")} onClick={() => setSelectedId(null)} className="rounded-lg p-1 text-muted-foreground hover:bg-muted">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <BuildingSvg spec={selected} night={night} className="mx-auto h-36 w-full" label={name(selected)} />
                <dl className="space-y-1 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{selected.tier ? t("focused") : t("gaveUpAfter")}</dt>
                    <dd className="tabular-nums text-foreground">{fm(selected.minutes)}</dd>
                  </div>
                  {selected.label ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">{t("workedOn")}</dt>
                      <dd className="min-w-0 truncate text-right text-foreground">
                        {selected.task_id ? (
                          <button type="button" className="text-primary hover:underline" onClick={() => router.push(`${routes.tasks}?focus=${selected.task_id}`)}>
                            {selected.label}
                          </button>
                        ) : (
                          selected.label
                        )}
                      </dd>
                    </div>
                  ) : null}
                </dl>
                {mine ? (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setMoving(selected)}>
                      <Move className="mr-1 h-4 w-4" />
                      {t("move")}
                    </Button>
                    {selected.tier === 0 ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={clear.isPending}
                        onClick={() =>
                          clear.mutate(selected.id, {
                            onSuccess: () => setSelectedId(null),
                            onError: () => toast.error(t("clearError")),
                          })
                        }
                      >
                        <Trash2 className="mr-1 h-4 w-4" />
                        {t("clear")}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </>
            </aside>
          ) : null}
        </div>
      )}
    </>
  );
}
