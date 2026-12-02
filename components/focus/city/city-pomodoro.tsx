"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, Drama, HeartPulse, House, Lock, ShieldAlert, Trees, type LucideIcon } from "lucide-react";

import { BuildingSvg } from "@/components/focus/city/building-svg";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { GROUPS, nextUnlock, previewPick } from "@/lib/focus/city/catalog";
import { seedOf } from "@/lib/focus/city/prng";
import type { BuildingSpec } from "@/lib/focus/city/templates";
import { formatMinutes } from "@/lib/focus/timer";
import { cn } from "@/lib/utils";
import { useSessionActionMutation } from "@/modules/focus/hooks";
import type { Building, CityCatalog, LiveSession } from "@/services/focus-service";

export const GROUP_ICON: Record<string, LucideIcon> = {
  home: House,
  learning: BookOpen,
  health: HeartPulse,
  culture: Drama,
  nature: Trees,
};

/** Durations offered when the city is on: each step can buy a bigger building. */
export const CITY_DURATIONS = [10, 25, 45, 60, 90, 120] as const;

/** The building a session would make (null under the minimum or with no catalog yet). */
export function specFor(
  catalog: CityCatalog | undefined,
  group: string,
  minutes: number,
  seedKey: string,
): BuildingSpec | null {
  if (!catalog) return null;
  const t = previewPick(catalog.templates, group, minutes, catalog.total_minutes);
  if (!t) return null;
  return { template_key: t.key, group_key: group, tier: t.tier, seed: seedOf(seedKey), width: t.width, depth: t.depth };
}

export function specOf(b: Building): BuildingSpec {
  return b;
}

/** Group, duration and what it builds — shown before a focus session starts. */
export function CityPlanner({
  catalog,
  group,
  onGroup,
  minutes,
  onMinutes,
  strict,
  onStrict,
}: {
  catalog: CityCatalog | undefined;
  group: string;
  onGroup: (g: string) => void;
  minutes: number;
  onMinutes: (m: number) => void;
  strict: boolean;
  onStrict: (on: boolean) => void;
}) {
  const t = useTranslations("focus.city");
  const tm = useTranslations("focus.stats");
  const fm = (m: number) => formatMinutes(m, tm("h"), tm("m"));
  const total = catalog?.total_minutes ?? 0;
  const pick = catalog ? previewPick(catalog.templates, group, minutes, total) : null;
  const next = catalog ? nextUnlock(catalog.templates, group, total) : null;
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label={t("groupLabel")} className="flex flex-wrap justify-center gap-1.5">
        {GROUPS.map((g) => {
          const Icon = GROUP_ICON[g];
          return (
            <button
              key={g}
              type="button"
              role="radio"
              aria-checked={group === g}
              onClick={() => onGroup(g)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm",
                group === g ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {t(`groups.${g}`)}
            </button>
          );
        })}
      </div>
      <div role="radiogroup" aria-label={t("durationLabel")} className="flex flex-wrap justify-center gap-1">
        {CITY_DURATIONS.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={minutes === m}
            onClick={() => onMinutes(m)}
            className={cn(
              "min-w-12 rounded-lg px-2 py-1 text-xs font-medium tabular-nums",
              minutes === m ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground",
            )}
          >
            {t("minutesShort", { m })}
          </button>
        ))}
      </div>
      <p className="text-center text-sm text-foreground">
        {pick ? t("willBuild", { name: t(`templates.${pick.key}`), minutes }) : t("tooShort", { min: catalog?.min_minutes ?? 10 })}
      </p>
      {next ? (
        <p className="flex items-center justify-center gap-1 text-center text-xs text-muted-foreground">
          <Lock className="h-3 w-3" />
          {t("nextUnlock", { name: t(`templates.${next.key}`), left: fm(next.unlock_minutes - total), at: fm(next.unlock_minutes) })}
        </p>
      ) : null}
      <label className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={strict} onChange={(e) => onStrict(e.target.checked)} />
        <ShieldAlert className="h-3.5 w-3.5" />
        {t("strict")}
      </label>
    </div>
  );
}

/** After a session: the new building (or the ruin). */
export function CelebrationDialog({ building, onClose }: { building: Building | null; onClose: () => void }) {
  const t = useTranslations("focus.city");
  const router = useRouter();
  if (!building) return null;
  const ruin = building.tier === 0;
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-center">{ruin ? t("ruinTitle") : t("builtTitle")}</DialogTitle>
        </DialogHeader>
        <BuildingSvg spec={building} className={cn("mx-auto h-44 w-full", !ruin && "motion-safe:animate-fade-in-up")} label={t(`templates.${building.template_key}`)} />
        <p className="text-center text-sm text-foreground">
          {ruin ? t("ruinBody") : t("builtBody", { name: t(`templates.${building.template_key}`), minutes: building.minutes })}
        </p>
        <DialogFooter className="sm:justify-center">
          <Button variant="outline" onClick={onClose}>
            {t("close")}
          </Button>
          <Button
            onClick={() => {
              onClose();
              router.push(`${routes.pomodoroCity}?b=${building.id}`);
            }}
          >
            {t("seeCity")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Confirms giving up a focus session that would leave a ruin. */
export function GiveUpDialog({ open, onConfirm, onClose }: { open: boolean; onConfirm: () => void; onClose: () => void }) {
  const t = useTranslations("focus.city");
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("giveUpTitle")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{t("giveUpBody")}</p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("keepGoing")}
          </Button>
          <Button className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={onConfirm}>
            {t("giveUp")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Seconds a strict session may stay out of sight before it is given up. */
export const STRICT_GRACE_MS = 15_000;

/**
 * Strict mode: leaving the tab for more than 15 seconds gives the session up (a ruin). A web page
 * can't watch other apps, and a closed browser can't report anything — this is self-discipline.
 */
export function useStrictGuard(current: LiveSession | null | undefined) {
  const t = useTranslations("focus.city");
  const toast = useToast();
  const act = useSessionActionMutation();
  const timer = useRef<number | null>(null);
  const leftAt = useRef<number | null>(null);
  const gaveUp = useRef(false);
  const active = Boolean(current && current.strict && current.kind === "focus" && current.status === "running");
  const id = current?.id;

  useEffect(() => {
    if (!active || !id) return;
    const onChange = () => {
      if (document.visibilityState === "hidden") {
        leftAt.current = Date.now();
        timer.current = window.setTimeout(() => {
          gaveUp.current = true;
          act.mutate({ action: "abandon", id });
        }, STRICT_GRACE_MS);
        return;
      }
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = null;
      if (gaveUp.current) toast.error(t("leftRuin"));
      else if (leftAt.current && Date.now() - leftAt.current > 2000) toast.info(t("leftBack"));
      leftAt.current = null;
      gaveUp.current = false;
    };
    document.addEventListener("visibilitychange", onChange);
    return () => {
      document.removeEventListener("visibilitychange", onChange);
      if (timer.current) window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, id]);
}
