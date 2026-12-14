import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminService, type AdminUser, type ListParams } from "@/services/admin-service";
import { adminSettingsService } from "@/services/admin-settings-service";
import { budgetService, type AdminBudgetListParams } from "@/services/budget-service";
import { portfolioService } from "@/services/portfolio-service";
import { settingsKeys } from "@/lib/query-keys";
import { useStepUp } from "@/components/admin/step-up-provider";
import { adminAuditService, type AuditLogParams } from "@/services/admin-audit-service";
import { adminSupportService, type AssignableRole } from "@/services/admin-support-service";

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
  const { run } = useStepUp();
  return useMutation({
    mutationFn: (input: Parameters<typeof adminService.createUser>[0]) => run(() => adminService.createUser(input)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "users"] }),
  });
}

export function useUpdateUserMutation() {
  const qc = useQueryClient();
  const { run } = useStepUp();
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: Parameters<typeof adminService.updateUser>[1] }) =>
      run(() => adminService.updateUser(userId, input)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminAuditKeys.all });
      return qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
  });
}

export function useDeleteUserMutation() {
  const qc = useQueryClient();
  const { run } = useStepUp();
  return useMutation({
    mutationFn: (userId: string) => run(() => adminService.deleteUser(userId)),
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
  const { run } = useStepUp();
  return useMutation({
    mutationFn: (orgId: string) => run(() => adminService.deleteOrg(orgId)),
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
  const { run } = useStepUp();
  return useMutation({
    mutationFn: (input: Parameters<typeof adminSettingsService.updateResendConfig>[0]) =>
      run(() => adminSettingsService.updateResendConfig(input)),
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
  const { run } = useStepUp();
  return useMutation({
    mutationFn: (input: Parameters<typeof adminSettingsService.updateSystemConfig>[0]) =>
      run(() => adminSettingsService.updateSystemConfig(input)),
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

// ---------------------------------------------------------------------------
// Audit trail and memberships
// ---------------------------------------------------------------------------

export const adminAuditKeys = {
  all: ["admin", "audit"] as const,
  list: (params: AuditLogParams) => [...adminAuditKeys.all, params] as const,
};

export function useAuditLogsQuery(params: AuditLogParams, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: adminAuditKeys.list(params),
    queryFn: () => adminAuditService.listAuditLogs(params),
    placeholderData: (prev) => prev,
    enabled: options.enabled ?? true,
  });
}

export function useUserMembershipsQuery(userId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "users", "memberships", userId],
    queryFn: () => adminAuditService.listUserMemberships(userId as string),
    enabled: Boolean(userId),
  });
}

// ---------------------------------------------------------------------------
// Support actions (users)
// ---------------------------------------------------------------------------

function useAfterUserChange() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: adminAuditKeys.all });
    return qc.invalidateQueries({ queryKey: ["admin", "users"] });
  };
}

export function useForceSignOutMutation() {
  const done = useAfterUserChange();
  const { run } = useStepUp();
  return useMutation({ mutationFn: (userId: string) => run(() => adminSupportService.forceSignOut(userId)), onSuccess: done });
}

export function useSendPasswordResetMutation() {
  const done = useAfterUserChange();
  const { run } = useStepUp();
  return useMutation({ mutationFn: (userId: string) => run(() => adminSupportService.sendPasswordReset(userId)), onSuccess: done });
}

export function useChangeEmailMutation() {
  const done = useAfterUserChange();
  const { run } = useStepUp();
  return useMutation({
    mutationFn: ({ userId, email }: { userId: string; email: string }) => run(() => adminSupportService.changeEmail(userId, email)),
    onSuccess: done,
  });
}

// ---------------------------------------------------------------------------
// Support actions (organizations)
// ---------------------------------------------------------------------------

function useAfterOrgChange(orgId: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: adminAuditKeys.all });
    qc.invalidateQueries({ queryKey: ["admin", "orgs"] });
    qc.invalidateQueries({ queryKey: ["admin", "users"] });
    // Members and invitations come from the tenant hooks.
    return qc.invalidateQueries({ predicate: (q) => JSON.stringify(q.queryKey).includes(orgId) });
  };
}

export function useOrgImpactQuery(orgId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["admin", "orgs", "impact", orgId],
    queryFn: () => adminSupportService.organizationImpact(orgId as string),
    enabled: Boolean(orgId) && enabled,
    staleTime: 0,
  });
}

export function useTransferOwnerMutation(orgId: string) {
  const done = useAfterOrgChange(orgId);
  const { run } = useStepUp();
  return useMutation({
    mutationFn: (newOwnerUserId: string) => run(() => adminSupportService.transferOwner(orgId, newOwnerUserId)),
    onSuccess: done,
  });
}

export function useAddOrgMemberMutation(orgId: string) {
  const done = useAfterOrgChange(orgId);
  const { run } = useStepUp();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: AssignableRole }) => run(() => adminSupportService.addMember(orgId, userId, role)),
    onSuccess: done,
  });
}

export function useChangeOrgMemberRoleMutation(orgId: string) {
  const done = useAfterOrgChange(orgId);
  const { run } = useStepUp();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: AssignableRole }) =>
      run(() => adminSupportService.changeMemberRole(orgId, userId, role)),
    onSuccess: done,
  });
}

export function useRemoveOrgMemberMutation(orgId: string) {
  const done = useAfterOrgChange(orgId);
  const { run } = useStepUp();
  return useMutation({ mutationFn: (userId: string) => run(() => adminSupportService.removeMember(orgId, userId)), onSuccess: done });
}

export function useRevokeInvitationMutation(orgId: string) {
  const done = useAfterOrgChange(orgId);
  const { run } = useStepUp();
  return useMutation({
    mutationFn: (invitationId: string) => run(() => adminSupportService.revokeInvitation(orgId, invitationId)),
    onSuccess: done,
  });
}
