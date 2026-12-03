"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Coffee, Pause, Play, Sofa, Target } from "lucide-react";

import { notify, playChime } from "@/components/focus/alarm";
import { useStrictGuard } from "@/components/focus/city/city-pomodoro";
import { useNow } from "@/components/focus/use-now";
import { routes } from "@/constants/routes";
import { usePathname, useRouter } from "@/i18n/navigation";
import { usePomodoroSettings } from "@/lib/focus/settings-store";
import { formatClock, progressAt, remainingAt } from "@/lib/focus/timer";
import { useCurrentSessionQuery, useSessionActionMutation } from "@/modules/focus/hooks";
import { useVisibleModules } from "@/modules/workspace/hooks";

const KIND_ICON = { focus: Target, short_break: Coffee, long_break: Sofa } as const;

/** A running session follows you around the app (hidden on /pomodoro, which shows it in full). */
export function FocusMiniPlayer() {
  const t = useTranslations("focus.pomodoro");
  const router = useRouter();
  const pathname = usePathname();
  const enabled = useVisibleModules().has("focus");
  const { data: current, refetch } = useCurrentSessionQuery(enabled);
  const act = useSessionActionMutation();
  const [settings] = usePomodoroSettings();
  const running = current?.status === "running";
  const now = useNow(1000, running);
  const onPage = pathname === routes.pomodoro;
  const remaining = current ? remainingAt(current, now) : 0;
  // Strict mode is watched on every page (this component is always mounted).
  useStrictGuard(current);

  const ended = useRef<string | null>(null);
  useEffect(() => {
    if (onPage || !current || !running || remaining > 0 || ended.current === current.id) return;
    ended.current = current.id;
    if (settings.sound) playChime();
    notify(
      current.kind === "focus" ? t("endFocusTitle") : t("endBreakTitle"),
      current.kind === "focus" ? t("endFocusBody") : t("endBreakBody"),
    );
    void refetch();
  }, [onPage, current, running, remaining, settings.sound, refetch, t]);

  if (!enabled || !current || onPage) return null;
  const Icon = KIND_ICON[current.kind];
  const pct = Math.round(progressAt(current, now) * 100);

  return (
    <div className="fixed bottom-20 right-4 z-30 md:bottom-6 md:right-6">
      <div className="surface-panel flex items-center gap-1 overflow-hidden rounded-full border border-border/70 py-1 pl-1 pr-1 shadow-float">
        <button
          type="button"
          onClick={() => router.push(routes.pomodoro)}
          className="flex items-center gap-2 rounded-full py-1 pl-2 pr-3 hover:bg-muted"
          aria-label={t("openTimer")}
        >
          <span
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-full"
            style={{ background: `conic-gradient(hsl(var(--module-focus)) ${pct}%, hsl(var(--muted)) 0)` }}
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-card">
              <Icon className="h-3.5 w-3.5" style={{ color: "hsl(var(--module-focus))" }} />
            </span>
          </span>
          <span className="font-mono text-base font-semibold tabular-nums text-foreground">{formatClock(remaining)}</span>
        </button>
        {/* Out of pauses (city): only the page offers giving up. */}
        {running && current.pauses_left === 0 ? null : (
          <button
            type="button"
            disabled={act.isPending}
            onClick={() => act.mutate({ action: running ? "pause" : "resume", id: current.id })}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary hover:bg-primary/20"
            aria-label={running ? t("pause") : t("resume")}
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}
