"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Lock, LayoutGrid } from "lucide-react";

import { BuildingSvg } from "@/components/focus/city/building-svg";
import { GROUP_ICON } from "@/components/focus/city/city-pomodoro";
import { ModuleGate } from "@/components/focus/module-gate";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { GROUPS } from "@/lib/focus/city/catalog";
import { seedOf } from "@/lib/focus/city/prng";
import { formatMinutes } from "@/lib/focus/timer";
import { cn } from "@/lib/utils";
import { useCatalogQuery, useCityEnabled, useCityQuery } from "@/modules/focus/hooks";
import type { CatalogTemplate } from "@/services/focus-service";

/**
 * Focus City collection: every building of the catalog by group. Built ones in colour with how
 * often; the rest as a silhouette with what it takes (focus time to unlock, session length).
 */
export default function CollectionPage() {
  return (
    <div className="animate-fade-in-up space-y-5">
      <ModuleGate>{(orgId) => <Collection orgId={orgId} />}</ModuleGate>
    </div>
  );
}

function Collection({ orgId }: { orgId: string }) {
  const t = useTranslations("focus.city");
  const ts = useTranslations("focus.stats");
  const router = useRouter();
  const enabled = useCityEnabled();
  const { data: catalog } = useCatalogQuery(orgId, enabled);
  const { data: city } = useCityQuery(orgId, {}, enabled);
  const fm = (m: number) => formatMinutes(m, ts("h"), ts("m"));

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of city?.buildings ?? []) if (b.tier > 0) m.set(b.template_key, (m.get(b.template_key) ?? 0) + 1);
    return m;
  }, [city]);
  const templates = catalog?.templates ?? [];
  const have = templates.filter((x) => counts.has(x.key)).length;
  const total = catalog?.total_minutes ?? 0;

  return (
    <>
      <PageHeader
        icon={<LayoutGrid className="h-5 w-5" />}
        title={t("collection")}
        description={t("collectionSubtitle")}
        actions={
          <Button variant="outline" onClick={() => router.push(routes.pomodoroCity)}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            {t("backToCity")}
          </Button>
        }
      />
      {templates.length ? (
        <div className="space-y-1.5">
          <p className="text-sm text-foreground">{t("collected", { have, total: templates.length })}</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={templates.length} aria-valuenow={have}>
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(have / templates.length) * 100}%` }} />
          </div>
        </div>
      ) : null}
      {GROUPS.map((g) => {
        const list = templates.filter((x) => x.group_key === g).sort((a, b) => a.tier - b.tier);
        if (!list.length) return null;
        const Icon = GROUP_ICON[g];
        return (
          <section key={g} className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Icon className="h-4 w-4 text-primary" />
              {t(`groups.${g}`)}
            </h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {list.map((x) => (
                <Card key={x.key} x={x} count={counts.get(x.key) ?? 0} total={total} name={t(`templates.${x.key}`)} fm={fm} />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function Card({
  x,
  count,
  total,
  name,
  fm,
}: {
  x: CatalogTemplate;
  count: number;
  total: number;
  name: string;
  fm: (m: number) => string;
}) {
  const t = useTranslations("focus.city");
  const locked = x.unlock_minutes > total;
  const spec = { template_key: x.key, group_key: x.group_key, tier: x.tier, seed: seedOf(x.key), width: x.width, depth: x.depth };
  return (
    <li className="surface-panel flex flex-col items-center gap-1.5 rounded-2xl p-3 text-center">
      <div className="relative w-full">
        <BuildingSvg
          spec={spec}
          className={cn("mx-auto h-24 w-full", !count && "opacity-30 [filter:brightness(0)_saturate(0)]")}
          label={name}
        />
        {locked && !count ? <Lock className="absolute right-1 top-1 h-4 w-4 text-muted-foreground" aria-hidden /> : null}
      </div>
      <p className="text-sm font-medium text-foreground">{name}</p>
      <p className="text-xs text-muted-foreground">
        {count
          ? t("builtTimes", { count })
          : locked
            ? t("lockedAt", { at: fm(x.unlock_minutes) })
            : t("needsSession", { minutes: x.min_minutes })}
      </p>
    </li>
  );
}
