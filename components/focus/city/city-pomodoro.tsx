"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, ChevronDown, Drama, HeartPulse, House, Lock, ShieldAlert, Trees, type LucideIcon } from "lucide-react";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GROUPS, nextUnlock, previewPick } from "@/lib/focus/city/catalog";
import { seedOf } from "@/lib/focus/city/prng";
import type { BuildingSpec } from "@/lib/focus/city/templates";
import { formatMinutes } from "@/lib/focus/timer";
import { cn } from "@/lib/utils";
import { useCityEnabled, useSessionActionMutation } from "@/modules/focus/hooks";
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

/**
 * Group, duration and strict mode, chosen before a focus session starts. Folded into one summary
 * line ("🏠 Townhouse · 25′ · Strict") that opens to change them.
 */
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
  const tp = useTranslations("focus.pomodoro");
  const tm = useTranslations("focus.stats");
  const [open, setOpen] = useState(false);
  const fm = (m: number) => formatMinutes(m, tm("h"), tm("m"));
  const total = catalog?.total_minutes ?? 0;
  const pick = catalog ? previewPick(catalog.templates, group, minutes, total) : null;
  const next = catalog ? nextUnlock(catalog.templates, group, total) : null;
  const Icon = GROUP_ICON[group] ?? House;
  return (
    <div className="rounded-2xl border border-border/70 bg-muted/30">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-sm hover:bg-muted/60"
      >
        <Icon className="h-4 w-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1 truncate text-foreground">
          {pick ? (
            <>
              <strong className="font-medium">{t(`templates.${pick.key}`)}</strong>
              <span className="text-muted-foreground"> · {t("minutesShort", { m: minutes })}</span>
            </>
          ) : (
            t("tooShort", { min: catalog?.min_minutes ?? 10 })
          )}
        </span>
        {strict ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
            <ShieldAlert className="h-3 w-3" />
            {tp("strictOn")}
          </span>
        ) : null}
        <span className="inline-flex shrink-0 items-center gap-0.5 text-xs text-muted-foreground">
          {tp("change")}
          <ChevronDown className={cn("h-3.5 w-3.5 transition", open && "rotate-180")} />
        </span>
      </button>
      {open ? (
        <div className="space-y-3 border-t border-border/60 px-3 pb-3 pt-3">
          <div role="radiogroup" aria-label={t("groupLabel")} className="flex flex-wrap justify-center gap-1.5">
            {GROUPS.map((g) => {
              const GIcon = GROUP_ICON[g];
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
                  <GIcon className="h-4 w-4" />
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
                  "min-w-12 rounded-lg px-2 py-1.5 text-xs font-medium tabular-nums",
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
      ) : null}
    </div>
  );
}

/**
 * Confirms stopping a focus session. `ruin`: it leaves a ruin (city on, past the first minute);
 * otherwise it is simply discarded. "Keep going" is the main button: stopping takes a decision.
 */
export function GiveUpDialog({
  open,
  ruin,
  onConfirm,
  onClose,
}: {
  open: boolean;
  ruin: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("focus.city");
  const tp = useTranslations("focus.pomodoro");
  const city = useCityEnabled();
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{ruin ? t("giveUpTitle") : tp("discardTitle")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {ruin ? t("giveUpBody") : city ? tp("discardBody") : tp("discardPlain")}
        </p>
        <DialogFooter className="gap-2">
          <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onConfirm}>
            {ruin ? t("giveUp") : tp("discard")}
          </Button>
          <Button autoFocus onClick={onClose}>
            {t("keepGoing")}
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
      // A given-up session is shown by the result dialog (FocusResultHost) on return.
      if (!gaveUp.current && leftAt.current && Date.now() - leftAt.current > 2000) toast.info(t("leftBack"));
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
