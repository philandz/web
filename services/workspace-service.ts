import { apiClient } from "@/lib/http/client";
import { parsePreferences, toWire, type ModuleKey, type Preferences } from "@/lib/appearance";

const BASE = "/api/identity";

export interface OrgModule {
  key: ModuleKey;
  enabled: boolean;
  updatedAt: number;
}

interface RawOrgModule {
  module_key: string;
  enabled: boolean;
  updated_at?: number;
}

function mapModule(m: RawOrgModule): OrgModule {
  return { key: m.module_key as ModuleKey, enabled: Boolean(m.enabled), updatedAt: m.updated_at ?? 0 };
}

/** Workspace modules and user preferences (ADR-0002, ADR-0005, plan 2026-12-01 M1). */
export const workspaceService = {
  async listOrgModules(orgId: string): Promise<OrgModule[]> {
    const raw = await apiClient.get<{ modules?: RawOrgModule[] }>(`${BASE}/organizations/${encodeURIComponent(orgId)}/modules`);
    return (raw.modules ?? []).map(mapModule);
  },

  async setOrgModule(orgId: string, key: ModuleKey, enabled: boolean): Promise<OrgModule> {
    const raw = await apiClient.patch<RawOrgModule>(
      `${BASE}/organizations/${encodeURIComponent(orgId)}/modules/${encodeURIComponent(key)}`,
      { enabled },
    );
    return mapModule(raw);
  },

  async getPreferences(): Promise<Preferences> {
    return parsePreferences(await apiClient.get<unknown>(`${BASE}/me/preferences`));
  },

  async updatePreferences(p: Preferences): Promise<Preferences> {
    return parsePreferences(await apiClient.put<unknown>(`${BASE}/me/preferences`, toWire(p)));
  },
};
