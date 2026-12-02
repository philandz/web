"use client";

import { useTranslations } from "next-intl";
import { Timer } from "lucide-react";

import { FocusStatsPanel } from "@/components/focus/focus-stats-panel";
import { ModuleGate } from "@/components/focus/module-gate";
import { PomodoroTimer } from "@/components/focus/pomodoro-view";
import { PageHeader } from "@/components/layout/page-header";

/** Pomodoro (Life OS M6.1): the timer runs on the server, this page only shows it. */
export default function PomodoroPage() {
  const t = useTranslations("focus.pomodoro");
  return (
    <div className="animate-fade-in-up space-y-5">
      <PageHeader icon={<Timer className="h-5 w-5" />} title={t("title")} description={t("subtitle")} />
      <ModuleGate>
        {(orgId) => (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <PomodoroTimer orgId={orgId} />
            <FocusStatsPanel orgId={orgId} />
          </div>
        )}
      </ModuleGate>
    </div>
  );
}
