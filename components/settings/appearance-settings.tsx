"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { SkinPicker } from "@/components/settings/skin-picker";
import { useToast } from "@/components/state/toast-provider";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { DEFAULT_PREFERENCES, THEMES, type ColorMode, type FontScale, type Preferences, type ThemeId } from "@/lib/appearance";
import { isFeatureEnabled } from "@/lib/features";
import { isDarkOnly, skinOf } from "@/lib/themes/registry";
import { cn } from "@/lib/utils";
import { useSkin } from "@/hooks/use-skin";
import { usePreferencesQuery, useUpdatePreferencesMutation } from "@/modules/workspace/hooks";

/** Settings › Appearance: theme, light/dark, font size, module colours (ADR-0005, ADR-0006). Saved per account. */
export function AppearanceSettings() {
  return isFeatureEnabled("uiRefresh") ? <RefreshedAppearanceSettings /> : <LegacyAppearanceSettings />;
}

/** ADR-0006: 13 themes; every theme but Deep night has a light and a dark version. */
function RefreshedAppearanceSettings() {
  const t = useTranslations("dashboard.settings.appearance");
  const toast = useToast();
  const { data, isLoading } = usePreferencesQuery();
  const save = useUpdatePreferencesMutation();
  const { dark } = useSkin();
  const prefs = data ?? DEFAULT_PREFERENCES;
  const skin = skinOf(prefs.theme);
  // An ADR-0005 "dark" theme meant dark mode: keep that meaning when the user changes something else.
  const colorMode: ColorMode = prefs.theme === "dark" && prefs.colorMode === "system" ? "dark" : prefs.colorMode;

  const update = (patch: Partial<Preferences>) =>
    save.mutate({ ...prefs, theme: skin, colorMode, ...patch }, { onError: () => toast.error(t("saveError")) });

  return (
    <div className={cn("space-y-6", isLoading && "pointer-events-none opacity-60")}>
      <div>
        <p className="text-sm font-medium text-foreground">{t("theme")}</p>
        <p className="mb-3 text-xs text-muted-foreground">{t("skinsHint")}</p>
        <SkinPicker value={skin} dark={dark} onPick={(id) => update({ theme: id })} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">{t("colorMode")}</p>
          {isDarkOnly(skin) ? (
            <p className="text-sm text-muted-foreground">{t("colorModeDarkOnly")}</p>
          ) : (
            <SegmentedControl
              value={colorMode}
              onChange={(v) => update({ colorMode: v as ColorMode })}
              options={(["system", "light", "dark"] as const).map((m) => ({ value: m, label: t(`modes.${m}`) }))}
            />
          )}
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">{t("fontScale")}</p>
          <SegmentedControl
            value={prefs.fontScale}
            onChange={(v) => update({ fontScale: v as FontScale })}
            options={(["sm", "md", "lg"] as const).map((m) => ({ value: m, label: t(`fontScales.${m}`) }))}
          />
        </div>
      </div>

      <ModuleColorsToggle checked={prefs.moduleColors} onChange={(v) => update({ moduleColors: v })} />
    </div>
  );
}

function ModuleColorsToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const t = useTranslations("dashboard.settings.appearance");
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-border p-3">
      <span>
        <span className="block text-sm font-medium text-foreground">{t("moduleColors")}</span>
        <span className="block text-xs text-muted-foreground">{t("moduleColorsHint")}</span>
      </span>
      <input
        type="checkbox"
        className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

function LegacyAppearanceSettings() {
  const t = useTranslations("dashboard.settings.appearance");
  const toast = useToast();
  const { data, isLoading } = usePreferencesQuery();
  const save = useUpdatePreferencesMutation();
  const prefs = data ?? DEFAULT_PREFERENCES;

  const update = (patch: Partial<Preferences>) =>
    save.mutate({ ...prefs, ...patch }, { onError: () => toast.error(t("saveError")) });

  const selectedTheme: ThemeId = prefs.theme === "dark" ? "light" : prefs.theme;
  const fixedMode = THEMES.find((x) => x.id === selectedTheme)?.mode ?? "any";

  return (
    <div className={cn("space-y-5", isLoading && "pointer-events-none opacity-60")}>
      <div>
        <p className="mb-2 text-sm font-medium text-foreground">{t("theme")}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {THEMES.map((theme) => {
            const active = theme.id === selectedTheme;
            const [bg, surface, accent] = theme.swatch;
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={active}
                onClick={() => update({ theme: theme.id })}
                className={cn(
                  "group relative rounded-2xl border p-2 text-left transition",
                  active ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/50",
                )}
              >
                <span className="block h-16 rounded-xl p-2" style={{ background: bg }}>
                  <span className="block h-full rounded-lg p-1.5" style={{ background: surface }}>
                    <span className="block h-2 w-10 rounded-full" style={{ background: accent }} />
                    <span className="mt-1.5 block h-1.5 w-14 rounded-full opacity-30" style={{ background: accent }} />
                  </span>
                </span>
                <span className="mt-2 flex items-center justify-between gap-1 px-0.5">
                  <span className="text-sm font-medium text-foreground">{t(`themes.${theme.id}`)}</span>
                  {active ? <Check className="h-4 w-4 text-primary" /> : null}
                </span>
                <span className="block px-0.5 text-xs text-muted-foreground">
                  {theme.mode === "any" ? t("modeAny") : theme.mode === "dark" ? t("modeDark") : t("modeLight")}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">{t("colorMode")}</p>
          {fixedMode === "any" ? (
            <SegmentedControl
              value={prefs.colorMode}
              onChange={(v) => update({ colorMode: v as ColorMode, theme: "light" })}
              options={(["system", "light", "dark"] as const).map((m) => ({ value: m, label: t(`modes.${m}`) }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{t("colorModeFixed")}</p>
          )}
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">{t("fontScale")}</p>
          <SegmentedControl
            value={prefs.fontScale}
            onChange={(v) => update({ fontScale: v as FontScale })}
            options={(["sm", "md", "lg"] as const).map((m) => ({ value: m, label: t(`fontScales.${m}`) }))}
          />
        </div>
      </div>

      <ModuleColorsToggle checked={prefs.moduleColors} onChange={(v) => update({ moduleColors: v })} />
    </div>
  );
}
