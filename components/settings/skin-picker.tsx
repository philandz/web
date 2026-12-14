"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { getSkin, SKIN_GROUPS, swatchOf } from "@/lib/themes/registry";
import { SKINS, type SkinId } from "@/lib/themes/tokens";

/**
 * The 13 ADR-0006 themes, grouped. Each card previews the theme's own page, sheet,
 * primary and mark colours in the light or dark version the user is looking at.
 */
export function SkinPicker({ value, dark, onPick }: { value: SkinId; dark: boolean; onPick: (id: SkinId) => void }) {
  const t = useTranslations("dashboard.settings.appearance");
  return (
    <div className="space-y-5">
      {SKIN_GROUPS.map((group) => {
        const skins = SKINS.filter((s) => s.group === group);
        return (
          <section key={group} aria-labelledby={`skin-group-${group}`}>
            <h3 id={`skin-group-${group}`} className="mb-2 text-sm font-medium text-muted-foreground">
              {t(`skinGroups.${group}`)}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {skins.map((skin) => {
                const active = skin.id === value;
                const [bg, surf, pri, mark] = swatchOf(skin.id, dark);
                const radius = Math.min(getSkin(skin.id).radius.control, 12);
                return (
                  <button
                    key={skin.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onPick(skin.id)}
                    className={cn(
                      "ui-control flex min-h-[44px] flex-col gap-2 rounded-xl border p-2 text-left transition-colors",
                      active ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/50",
                    )}
                  >
                    <span aria-hidden="true" className="flex h-16 w-full gap-1.5 rounded-lg p-2" style={{ background: bg }}>
                      <span className="flex flex-1 flex-col justify-between rounded-md p-1.5" style={{ background: surf }}>
                        <span className="block h-1.5 w-3/4 rounded-full" style={{ background: pri, opacity: 0.25 }} />
                        <span className="flex items-center gap-1.5">
                          <span className="block h-3.5 w-10" style={{ background: pri, borderRadius: radius }} />
                          <span className="block h-2 w-2 rounded-full" style={{ background: mark }} />
                        </span>
                      </span>
                    </span>
                    <span className="flex items-start justify-between gap-2 px-0.5">
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-foreground">{t(`skins.${skin.id}.name`)}</span>
                        <span className="block text-xs text-muted-foreground">{t(`skins.${skin.id}.desc`)}</span>
                        {skin.pack ? <span className="mt-1 block text-xs text-muted-foreground">{t("hasArt")}</span> : null}
                      </span>
                      {active ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
