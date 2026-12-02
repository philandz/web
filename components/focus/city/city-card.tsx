"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Building2 } from "lucide-react";

import { CityThumbnail } from "@/components/focus/city/city-map";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { useCityEnabled, useCityQuery } from "@/modules/focus/hooks";

/** A small view of the city (latest buildings, or those of a period) linking to the City page. */
export function CityCard({ orgId, from, to, title }: { orgId: string; from?: string; to?: string; title?: string }) {
  const t = useTranslations("focus.city");
  const router = useRouter();
  const on = useCityEnabled();
  const { data: city } = useCityQuery(orgId, { from, to }, on);
  // The newest 40 keep the thumbnail small and fast.
  const shown = useMemo(() => (city?.buildings ?? []).slice(-40), [city]);
  if (!on) return null;
  return (
    <section className="surface-panel space-y-2 rounded-2xl p-4">
      <div className="flex items-center gap-2">
        <h2 className="flex flex-1 items-center gap-2 text-sm font-semibold text-foreground">
          <Building2 className="h-4 w-4" style={{ color: "hsl(var(--module-focus))" }} />
          {title ?? t("cardTitle")}
        </h2>
        <button type="button" onClick={() => router.push(routes.pomodoroCity)} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
          {t("seeCity")}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
      {shown.length ? (
        <button type="button" className="block w-full" onClick={() => router.push(routes.pomodoroCity)} aria-label={t("seeCity")}>
          <CityThumbnail buildings={shown} className="h-40 w-full" label={t("mapLabel", { count: shown.length })} />
        </button>
      ) : (
        <p className="text-sm text-muted-foreground">{t("cardEmpty")}</p>
      )}
      {city ? (
        <p className="text-xs text-muted-foreground">
          {t("cardSummary", { count: city.count })}
          {city.ruins ? ` · ${t("ruins", { count: city.ruins })}` : ""}
        </p>
      ) : null}
    </section>
  );
}
