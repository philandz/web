import { apiClient } from "@/lib/http/client";

const BASE = "/api/admin";

export type AssignableRole = "admin" | "member";

export interface OrgImpact {
  activeMembers: number;
  pendingInvitations: number;
  budgets: number;
  budgetMembers: number;
}

export interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
}

export interface SearchResults {
  users: SearchHit[];
  organizations: SearchHit[];
  budgets: SearchHit[];
}

interface RawHit {
  id: string;
  title: string;
  subtitle?: string;
}

const hits = (list?: RawHit[]): SearchHit[] =>
  (list ?? []).map((h) => ({ id: h.id, title: h.title, subtitle: h.subtitle ?? "" }));

/** Super-admin support actions on users and organizations, plus the console search. */
export const adminSupportService = {
  forceSignOut: (userId: string) => apiClient.post<{ message: string }>(`${BASE}/users/${userId}/sign-out`),
  sendPasswordReset: (userId: string) => apiClient.post<{ message: string }>(`${BASE}/users/${userId}/password-reset`),
  changeEmail: (userId: string, email: string) => apiClient.patch(`${BASE}/users/${userId}/email`, { email }),

  transferOwner: (orgId: string, newOwnerUserId: string) =>
    apiClient.post<{ message: string }>(`${BASE}/organizations/${orgId}/transfer-owner`, { new_owner_user_id: newOwnerUserId }),
  addMember: (orgId: string, userId: string, role: AssignableRole) =>
    apiClient.post<{ message: string }>(`${BASE}/organizations/${orgId}/members`, { user_id: userId, role }),
  changeMemberRole: (orgId: string, userId: string, role: AssignableRole) =>
    apiClient.patch<{ message: string }>(`${BASE}/organizations/${orgId}/members/${userId}`, { role }),
  removeMember: (orgId: string, userId: string) =>
    apiClient.request<{ message: string }>(`${BASE}/organizations/${orgId}/members/${userId}`, { method: "DELETE" }),
  revokeInvitation: (orgId: string, invitationId: string) =>
    apiClient.request<{ message: string }>(`${BASE}/organizations/${orgId}/invitations/${invitationId}`, { method: "DELETE" }),

  async organizationImpact(orgId: string): Promise<OrgImpact> {
    const raw = await apiClient.get<{
      active_members: number;
      pending_invitations: number;
      budgets: number;
      budget_members: number;
    }>(`${BASE}/organizations/${orgId}/impact`);
    return {
      activeMembers: raw.active_members ?? 0,
      pendingInvitations: raw.pending_invitations ?? 0,
      budgets: raw.budgets ?? 0,
      budgetMembers: raw.budget_members ?? 0,
    };
  },

  async search(q: string, signal?: AbortSignal): Promise<SearchResults> {
    const raw = await apiClient.get<{ users?: RawHit[]; organizations?: RawHit[]; budgets?: RawHit[] }>(
      `${BASE}/search?q=${encodeURIComponent(q)}`,
      { signal },
    );
    return { users: hits(raw.users), organizations: hits(raw.organizations), budgets: hits(raw.budgets) };
  },
};
