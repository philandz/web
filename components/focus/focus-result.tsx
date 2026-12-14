"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Coffee, PartyPopper } from "lucide-react";

import { useAmbientSound } from "@/components/focus/ambient";
import { BuildingSvg } from "@/components/focus/city/building-svg";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { todayYmd } from "@/lib/date/calendar";
import { focusKeys } from "@/lib/query-keys";
import { usePomodoroSettings } from "@/lib/focus/settings-store";
import { focusDone, minutesOf, nextKind } from "@/lib/focus/timer";
import { cn } from "@/lib/utils";
import {
  useCurrentSessionQuery,
  useMarkSeenMutation,
  useSessionActionMutation,
  useSessionsQuery,
  useUnseenSessionQuery,
} from "@/modules/focus/hooks";
import { useVisibleModules } from "@/modules/workspace/hooks";
import type { FocusSession } from "@/services/focus-service";

/**
 * How a focus session ended: the new building, the ruin, or (city off) the minutes done. Offers the
 * break that comes next when nothing else is running.
 */
export function SessionResultDialog({
  session,
  away,
  onClose,
}: {
  session: FocusSession | null;
  /** It ended while the person wasn't watching. */
  away?: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("focus.city");
  const router = useRouter();
  const [settings] = usePomodoroSettings();
  const today = todayYmd();
  const { data: current } = useCurrentSessionQuery(Boolean(session));
  const { data: todaySessions = [] } = useSessionsQuery(session?.org_id ?? null, today, today, Boolean(session));
  const act = useSessionActionMutation();
  if (!session) return null;

  const b = session.building ?? null;
  const ruin = b?.tier === 0;
  const minutes = Math.round(session.elapsed_seconds / 60);
  const title = b ? (ruin ? t("ruinTitle") : t("builtTitle")) : t("doneTitle");
  const body = b
    ? ruin
      ? session.end_reason === "left"
        ? t("leftRuinBody")
        : t("ruinBody")
      : t("builtBody", { name: t(`templates.${b.template_key}`), minutes: b.minutes })
    : session.label
      ? t("doneBodyOn", { minutes, label: session.label })
      : t("doneBody", { minutes });
  // A finished session offers its break, unless something already runs (e.g. auto-start).
  const breakKind = nextKind("focus", Math.max(1, focusDone(todaySessions)), settings);
  const offerBreak = session.status === "done" && !current;
  const breakMinutes = minutesOf(breakKind, settings);

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-center">{title}</DialogTitle>
          {away ? <DialogDescription className="text-center">{t("whileAway")}</DialogDescription> : null}
        </DialogHeader>
        {b ? (
          <BuildingSvg
            spec={b}
            className={cn("mx-auto h-48 w-full", !ruin && "motion-safe:animate-fade-in-up")}
            label={t(`templates.${b.template_key}`)}
          />
        ) : (
          <PartyPopper className="mx-auto h-14 w-14 text-primary" aria-hidden />
        )}
        <p className="text-center text-sm text-foreground">{body}</p>
        <DialogFooter className="gap-2 sm:justify-center">
          {b ? (
            <Button
              variant="outline"
              onClick={() => {
                onClose();
                router.push(`${routes.pomodoroCity}?b=${b.id}`);
              }}
            >
              {t("seeCity")}
            </Button>
          ) : null}
          {offerBreak ? (
            <Button
              autoFocus
              disabled={act.isPending}
              onClick={() => {
                act.mutate({
                  action: "start",
                  orgId: session.org_id,
                  input: { kind: breakKind, planned_minutes: breakMinutes },
                });
                onClose();
              }}
            >
              <Coffee className="mr-2 h-4 w-4" />
              {breakKind === "long_break"
                ? t("takeLongBreak", { minutes: breakMinutes })
                : t("takeBreak", { minutes: breakMinutes })}
            </Button>
          ) : (
            <Button autoFocus onClick={onClose}>
              {t("close")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Always mounted (app shell): shows a focus session that ended while you weren't watching — on
 * another page or device, with the app closed, or given up by strict mode — once. Also plays the
 * background sound while a focus session runs, on every page.
 */
export function FocusResultHost() {
  const enabled = useVisibleModules().has("focus");
  const qc = useQueryClient();
  const { data: current } = useCurrentSessionQuery(enabled);
  const { data: unseen } = useUnseenSessionQuery(enabled);
  const seen = useMarkSeenMutation();
  const [settings] = usePomodoroSettings();

  // A session just closed (it was open, now it isn't): look for how it ended.
  const open = useRef<string | null>(null);
  useEffect(() => {
    if (current) {
      open.current = current.id;
    } else if (open.current) {
      open.current = null;
      void qc.invalidateQueries({ queryKey: focusKeys.unseen() });
    }
  }, [current, qc]);

  useAmbientSound(settings.ambient, settings.ambientVolume, current?.kind === "focus" && current.status === "running");

  if (!enabled || !unseen) return null;
  return (
    <SessionResultDialog
      session={unseen}
      // Ended a while ago (by the server's clock): the person wasn't there to see it.
      away={unseen.server_now - unseen.ended_at > 90}
      onClose={() => seen.mutate(unseen.id)}
    />
  );
}
