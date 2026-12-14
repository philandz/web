import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { DEFAULT_PREFERENCES, writeCachedPreferences, type ModuleKey, type Preferences } from "@/lib/appearance";
import { createLatestSaver } from "@/lib/latest-saver";
import { useAuthStore } from "@/lib/auth-store";
import { workspaceKeys } from "@/lib/query-keys";
import { workspaceService, type OrgModule } from "@/services/workspace-service";

/** Module catalogue as identity returns it; finance first, the rest "coming soon" until each phase ships. */
export const MODULE_ORDER: ModuleKey[] = ["finance", "planner", "focus", "notes", "tools", "review"];
/** Modules whose screens exist in this build. Others can be switched on but only show a placeholder. */
export const SHIPPED_MODULES: ModuleKey[] = ["finance", "planner", "focus", "notes", "tools", "review"];

export function usePreferencesQuery() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: workspaceKeys.preferences(),
    queryFn: async () => {
      const p = await workspaceService.getPreferences();
      writeCachedPreferences(p);
      return p;
    },
    enabled: Boolean(token),
    staleTime: 5 * 60_000,
  });
}

/**
 * One save queue for every screen that edits preferences (theme picker, settings, modules):
 * the last choice is the one stored, and a slower earlier response cannot overwrite it.
 */
const savePreferences = createLatestSaver((p: Preferences) => workspaceService.updatePreferences(p));

export function useUpdatePreferencesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: Preferences) => savePreferences(p),
    // Apply at once; roll back if the save fails.
    onMutate: async (p) => {
      await qc.cancelQueries({ queryKey: workspaceKeys.preferences() });
      const previous = qc.getQueryData<Preferences>(workspaceKeys.preferences());
      qc.setQueryData(workspaceKeys.preferences(), p);
      writeCachedPreferences(p);
      return { previous, wanted: p };
    },
    onError: (_e, _p, ctx) => {
      // Only undo if nothing newer was chosen meanwhile.
      if (qc.getQueryData<Preferences>(workspaceKeys.preferences()) !== ctx?.wanted) return;
      const prev = ctx?.previous ?? DEFAULT_PREFERENCES;
      qc.setQueryData(workspaceKeys.preferences(), prev);
      writeCachedPreferences(prev);
    },
    onSuccess: (outcome) => {
      // An outdated response would repaint an older choice over the newer one.
      if (!outcome.latest) return;
      qc.setQueryData(workspaceKeys.preferences(), outcome.result);
      writeCachedPreferences(outcome.result);
    },
  });
}

export function useOrgModulesQuery(orgId: string | null) {
  return useQuery({
    queryKey: workspaceKeys.modules(orgId ?? ""),
    queryFn: () => workspaceService.listOrgModules(orgId!),
    enabled: Boolean(orgId),
    staleTime: 60_000,
  });
}

export function useSetOrgModuleMutation(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, enabled }: { key: ModuleKey; enabled: boolean }) => workspaceService.setOrgModule(orgId, key, enabled),
    onSuccess: (updated) => {
      qc.setQueryData<OrgModule[]>(workspaceKeys.modules(orgId), (list) =>
        (list ?? []).map((m) => (m.key === updated.key ? updated : m)),
      );
    },
  });
}

/** Modules the user sees in navigation: enabled for the org and not hidden by the user. Finance is always on. */
export function useVisibleModules(): Set<ModuleKey> {
  const orgId = useAuthStore((s) => s.selectedOrgId);
  const { data: modules } = useOrgModulesQuery(orgId);
  const { data: prefs } = usePreferencesQuery();
  const hidden = new Set(prefs?.hiddenModules ?? []);
  const visible = new Set<ModuleKey>(["finance"]);
  for (const m of modules ?? []) if (m.enabled && !hidden.has(m.key)) visible.add(m.key);
  return visible;
}
