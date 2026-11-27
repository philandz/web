import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminService, type AdminUser, type ListParams } from "@/services/admin-service";
import { adminSettingsService } from "@/services/admin-settings-service";
import { budgetService, type AdminBudgetListParams } from "@/services/budget-service";
import { portfolioService } from "@/services/portfolio-service";
import { settingsKeys } from "@/lib/query-keys";

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export function useAdminUsersQuery(params: ListParams = {}) {
  return useQuery({
    queryKey: ["admin", "users", params],
    queryFn: () => adminService.listUsers(params),
    placeholderData: (prev) => prev,
  });
}

export function useAdminUserQuery(userId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "users", "detail", userId],
    queryFn: () => adminService.getUser(userId as string),
    enabled: Boolean(userId),
  });
}

export function useCreateUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: adminService.createUser,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "users"] }),
  });
}

export function useUpdateUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: Parameters<typeof adminService.updateUser>[1] }) =>
      adminService.updateUser(userId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "users"] }),
  });
}

export function useDeleteUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: adminService.deleteUser,
    onSuccess: (_data, userId) => {
      // A deleted record must not be re-fetched by a screen that is still showing it.
      qc.removeQueries({ queryKey: ["admin", "users", "detail", userId] });
      return qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Organizations
// ---------------------------------------------------------------------------

export function useAdminOrgsQuery(params: ListParams = {}) {
  return useQuery({
    queryKey: ["admin", "orgs", params],
    queryFn: () => adminService.listOrgs(params),
    placeholderData: (prev) => prev,
  });
}

export function useAdminOrgQuery(orgId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "orgs", "detail", orgId],
    queryFn: () => adminService.getOrg(orgId as string),
    enabled: Boolean(orgId),
  });
}

export function useCreateOrgMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: adminService.createOrg,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "orgs"] }),
  });
}

export function useUpdateOrgMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orgId, input }: { orgId: string; input: Parameters<typeof adminService.updateOrg>[1] }) =>
      adminService.updateOrg(orgId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "orgs"] }),
  });
}

export function useDeleteOrgMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: adminService.deleteOrg,
    onSuccess: (_data, orgId) => {
      qc.removeQueries({ queryKey: ["admin", "orgs", "detail", orgId] });
      return qc.invalidateQueries({ queryKey: ["admin", "orgs"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Platform settings — Resend
// ---------------------------------------------------------------------------

export function useResendConfigQuery() {
  return useQuery({
    queryKey: settingsKeys.resend(),
    queryFn: () => adminSettingsService.getResendConfig()
  });
}

export function useUpdateResendConfigMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: adminSettingsService.updateResendConfig,
    onSuccess: () => qc.invalidateQueries({ queryKey: settingsKeys.all })
  });
}

export function useTestResendConfigMutation() {
  return useMutation({
    mutationFn: adminSettingsService.testResendConfig
  });
}

export function useSystemConfigQuery() {
  return useQuery({
    queryKey: [...settingsKeys.all, "system"] as const,
    queryFn: () => adminSettingsService.getSystemConfig()
  });
}

export function useUpdateSystemConfigMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: adminSettingsService.updateSystemConfig,
    onSuccess: () => qc.invalidateQueries({ queryKey: [...settingsKeys.all, "system"] })
  });
}

// ---------------------------------------------------------------------------
// Platform-wide budget view (super-admin only)
// ---------------------------------------------------------------------------

export const adminBudgetKeys = {
  all: ["admin", "budgets"] as const,
  lists: () => [...adminBudgetKeys.all, "list"] as const,
  list: (params: AdminBudgetListParams) => [...adminBudgetKeys.lists(), params] as const,
};

export function useAdminBudgetsQuery(params: AdminBudgetListParams = {}) {
  return useQuery({
    queryKey: adminBudgetKeys.list(params),
    queryFn: () => budgetService.listBudgetsAdmin(params),
    placeholderData: (prev) => prev
  });
}

// ---------------------------------------------------------------------------
// Portfolio refresh (super-admin action)
// ---------------------------------------------------------------------------

export function useRefreshPortfolioMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (budgetId: string) => portfolioService.refreshPortfolio(budgetId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminBudgetKeys.all });
    },
  });
}

// ---------------------------------------------------------------------------
// Resolving ids to names (owners of organizations)
// ---------------------------------------------------------------------------

/** Display data for a set of user ids, one cached request per id; works past any list page size. */
export function useAdminUsersByIds(ids: string[]) {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  const results = useQueries({
    queries: unique.map((id) => ({
      queryKey: ["admin", "users", "detail", id],
      queryFn: () => adminService.getUser(id),
      staleTime: 60_000,
      retry: false,
    })),
  });
  const byId = new Map<string, { user?: AdminUser; missing: boolean; loading: boolean }>();
  unique.forEach((id, i) => {
    const r = results[i];
    byId.set(id, { user: r.data, missing: r.isError, loading: r.isLoading });
  });
  return byId;
}
