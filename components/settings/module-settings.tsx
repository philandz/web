"use client";

import { useTranslations } from "next-intl";

import { useToast } from "@/components/state/toast-provider";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_PREFERENCES, type ModuleKey } from "@/lib/appearance";
import { MODULE_META } from "@/lib/modules";
import { cn } from "@/lib/utils";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";
import {
  MODULE_ORDER,
  SHIPPED_MODULES,
  useOrgModulesQuery,
  usePreferencesQuery,
  useSetOrgModuleMutation,
  useUpdatePreferencesMutation,
} from "@/modules/workspace/hooks";

function Switch({ checked, disabled, onChange, label }: { checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-primary" : "bg-muted",
      )}
    >
      <span className={cn("inline-block h-5 w-5 rounded-full bg-background shadow transition", checked ? "translate-x-5" : "translate-x-0.5")} />
    </button>
  );
}

/**
 * Workspace modules: owner/admin turn modules on for the whole org; every member can hide an enabled
 * module from their own navigation (ADR-0002). Finance is always on.
 */
export function ModuleSettings() {
  const t = useTranslations("dashboard.settings.modules");
  const toast = useToast();
  const tenant = useTenantContext();
  const orgId = tenant.selectedOrgId ?? "";
  const { data: modules, isLoading } = useOrgModulesQuery(orgId || null);
  const setModule = useSetOrgModuleMutation(orgId);
  const { data: prefs } = usePreferencesQuery();
  const savePrefs = useUpdatePreferencesMutation();
  const canManage = tenant.permissions.canManageOrganization;
  const hidden = new Set(prefs?.hiddenModules ?? []);

  const toggleHidden = (key: ModuleKey, show: boolean) => {
    const base = prefs ?? DEFAULT_PREFERENCES;
    const next = show ? base.hiddenModules.filter((m) => m !== key) : [...base.hiddenModules, key];
    savePrefs.mutate({ ...base, hiddenModules: next }, { onError: () => toast.error(t("saveError")) });
  };

  if (isLoading) return <p className="text-sm text-muted-foreground">{t("loading")}</p>;

  const byKey = new Map((modules ?? []).map((m) => [m.key, m]));

  return (
    <ul className="divide-y divide-border rounded-2xl border border-border">
      {MODULE_ORDER.map((key) => {
        const meta = MODULE_META[key];
        const Icon = meta.icon;
        const enabled = key === "finance" || Boolean(byKey.get(key)?.enabled);
        const shipped = SHIPPED_MODULES.includes(key);
        return (
          <li key={key} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <span
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ background: `hsl(var(${meta.colorVar}) / 0.15)`, color: `hsl(var(${meta.colorVar}))` }}
            >
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                {t(`names.${key}`)}
                {!shipped ? <Badge variant="secondary">{t("comingSoon")}</Badge> : null}
              </p>
              <p className="text-xs text-muted-foreground">{t(`descriptions.${key}`)}</p>
            </div>
            <div className="flex items-center gap-5">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{t("orgToggle")}</span>
                <Switch
                  label={t("orgToggle")}
                  checked={enabled}
                  disabled={key === "finance" || !canManage || setModule.isPending}
                  onChange={(v) =>
                    setModule.mutate({ key, enabled: v }, { onError: () => toast.error(t("saveError")) })
                  }
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{t("showInMenu")}</span>
                <Switch
                  label={t("showInMenu")}
                  checked={enabled && !hidden.has(key)}
                  disabled={key === "finance" || !enabled}
                  onChange={(v) => toggleHidden(key, v)}
                />
              </div>
            </div>
          </li>
        );
      })}
      {!canManage ? <li className="p-4 text-xs text-muted-foreground">{t("adminOnly")}</li> : null}
    </ul>
  );
}
