"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Building2, Crown, MoreHorizontal, Pencil, Power, Trash2, UserMinus, UserPlus, Users, XCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { type AdminColumn, AdminTable } from "@/components/admin/admin-table";
import { EditOrgDialog } from "@/components/admin/org-dialogs";
import { AddOrgMemberDialog } from "@/components/admin/org-member-dialogs";
import { AuditLogList } from "@/components/admin/audit-log-list";
import { IdWithCopy } from "@/components/admin/copy-button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/layout/page-header";
import { StatusChip, TypeChip } from "@/components/philand/data-table";
import { PageErrorState } from "@/components/state/page-error-state";
import { PageLoadingState } from "@/components/state/page-loading-state";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { routes } from "@/constants/routes";
import { Link, useRouter } from "@/i18n/navigation";
import { notifyAdminError } from "@/lib/admin/errors";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  useAdminBudgetsQuery,
  useAdminOrgQuery,
  useAdminUserQuery,
  useChangeOrgMemberRoleMutation,
  useDeleteOrgMutation,
  useOrgImpactQuery,
  useRemoveOrgMemberMutation,
  useRevokeInvitationMutation,
  useTransferOwnerMutation,
  useUpdateOrgMutation,
} from "@/modules/admin/hooks";
import { useOrgInvitationsQuery, useOrgMembersQuery } from "@/modules/tenant/hooks";
import type { Budget } from "@/services/budget-service";
import type { OrgInvitation, OrgMember } from "@/types/identity";

function Section({ title, count, action, children }: { title: string; count?: number; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">
          {title}
          {count !== undefined ? <span className="ml-2 text-xs font-normal text-muted-foreground">{count}</span> : null}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function AdminOrganizationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations("admin.orgs");
  const tb = useTranslations("budget");
  const tc = useTranslations("admin.common");
  const tt = useTranslations("admin.table");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();

  const orgQuery = useAdminOrgQuery(id);
  const org = orgQuery.data;
  const owner = useAdminUserQuery(org?.ownerId);
  const members = useOrgMembersQuery(id ?? null);
  const invitations = useOrgInvitationsQuery(id ?? null);
  const budgets = useAdminBudgetsQuery({ orgId: id, pageSize: 5 });

  const ts = useTranslations("admin.orgSupport");
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<OrgMember | null>(null);
  const [promoting, setPromoting] = useState<OrgMember | null>(null);
  const [revoking, setRevoking] = useState<OrgInvitation | null>(null);
  const impact = useOrgImpactQuery(id, deleting);
  const roleMutation = useChangeOrgMemberRoleMutation(id ?? "");
  const removeMutation = useRemoveOrgMemberMutation(id ?? "");
  const transferMutation = useTransferOwnerMutation(id ?? "");
  const revokeMutation = useRevokeInvitationMutation(id ?? "");
  const updateMutation = useUpdateOrgMutation();
  const deleteMutation = useDeleteOrgMutation();

  if (orgQuery.isLoading) return <PageLoadingState />;
  if (orgQuery.isError || !org) {
    return (
      <PageErrorState
        message={t("notFound")}
        action={<Button size="sm" variant="outline" onClick={() => orgQuery.refetch()}>{tt("retry")}</Button>}
      />
    );
  }

  const roleLabel = (role: string) =>
    role === "owner" ? t("roleOwner") : role === "admin" ? t("roleAdmin") : t("roleMember");

  const memberColumns: AdminColumn<OrgMember>[] = [
    { key: "name", header: t("colName"), cell: (m) => <span className="font-medium">{m.displayName}</span> },
    { key: "email", header: t("colEmail"), cell: (m) => <span className="text-muted-foreground">{m.email}</span> },
    { key: "role", header: t("colRole"), cell: (m) => <TypeChip value={m.role} label={roleLabel(m.role)} /> },
    { key: "joined", header: t("colJoined"), cell: (m) => (m.joinedAt ? formatDate(m.joinedAt, locale) : "—") },
  ];
  const invitationColumns: AdminColumn<OrgInvitation>[] = [
    { key: "email", header: t("colEmail"), cell: (i) => <span className="font-medium">{i.inviteeEmail}</span> },
    { key: "role", header: t("colRole"), cell: (i) => <TypeChip value={i.orgRole} label={roleLabel(i.orgRole)} /> },
    { key: "expires", header: t("colExpires"), cell: (i) => (i.expiresAt ? formatDate(i.expiresAt, locale) : "—") },
  ];
  const typeLabel = (type: string) => tb(`type${type.charAt(0).toUpperCase()}${type.slice(1)}` as never);
  const budgetColumns: AdminColumn<Budget>[] = [
    { key: "name", header: t("colName"), cell: (b) => <span className="font-medium">{b.name}</span> },
    { key: "type", header: t("colType"), cell: (b) => <span className="text-muted-foreground">{typeLabel(b.type)}</span> },
    { key: "members", header: t("members"), cell: (b) => b.memberCount },
  ];

  function toggleStatus() {
    if (!org) return;
    const next = org.status === "active" ? "disabled" : "active";
    updateMutation.mutate(
      { orgId: org.id, input: { status: next } },
      {
        onSuccess: () => toast.success(next === "disabled" ? t("disableSuccess") : t("enableSuccess")),
        onError: () => toast.error(t("statusError")),
      },
    );
  }

  const memberTotal = members.data?.length ?? 0;
  const budgetTotal = budgets.data?.total ?? 0;

  return (
    <div className="space-y-6 animate-fade-in-up">
      <Link href={routes.adminOrgs} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />{t("back")}
      </Link>

      <PageHeader
        title={org.name}
        description={<StatusChip value={org.status} label={org.status === "active" ? t("statusActive") : t("statusDisabled")} />}
        icon={<Building2 className="h-5 w-5" />}
        actions={(
          <>
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil className="mr-1.5 h-4 w-4" />{t("edit")}</Button>
            <Button size="sm" variant="outline" disabled={updateMutation.isPending} onClick={toggleStatus}>
              <Power className="mr-1.5 h-4 w-4" />{org.status === "active" ? t("disable") : t("enable")}
            </Button>
            <Button size="sm" variant="outline" className="border-destructive text-destructive hover:bg-destructive/10" onClick={() => setDeleting(true)}>
              <Trash2 className="mr-1.5 h-4 w-4" />{t("delete")}
            </Button>
          </>
        )}
      />

      <Section title={t("info")}>
        <dl className="surface-panel grid gap-x-6 gap-y-3 rounded-2xl p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">{t("owner")}</dt>
            <dd className="text-foreground">
              {owner.data ? `${owner.data.displayName} · ${owner.data.email}` : owner.isError ? t("ownerUnknown") : "…"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("createdAt")}</dt>
            <dd className="text-foreground">{org.createdAt ? formatDateTime(org.createdAt, locale) : "—"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">{t("orgId")}</dt>
            <dd><IdWithCopy id={org.id} /></dd>
          </div>
        </dl>
      </Section>

      <Section
        title={t("members")}
        count={memberTotal}
        action={(
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
            <UserPlus className="mr-1.5 h-4 w-4" aria-hidden />{ts("addMember")}
          </Button>
        )}
      >
        <AdminTable
          columns={memberColumns}
          rows={members.data ?? []}
          rowKey={(m) => m.userId}
          loading={members.isLoading}
          error={members.isError}
          onRetry={() => members.refetch()}
          emptyMessage={t("membersEmpty")}
          onRowClick={(m) => router.push(`${routes.adminUsers}?user=${m.userId}`)}
          rowActions={(m) =>
            m.role === "owner" ? null : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={ts("memberActions", { name: m.displayName })}>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() =>
                      roleMutation.mutate(
                        { userId: m.userId, role: m.role === "admin" ? "member" : "admin" },
                        {
                          onSuccess: () => toast.success(ts("roleChanged")),
                          onError: (err) => notifyAdminError(toast, err, ts("roleError")),
                        },
                      )
                    }
                  >
                    <Users className="mr-2 h-4 w-4" />
                    {m.role === "admin" ? ts("makeMember") : ts("makeAdmin")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setPromoting(m)}>
                    <Crown className="mr-2 h-4 w-4" />{ts("makeOwner")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive" onClick={() => setRemoving(m)}>
                    <UserMinus className="mr-2 h-4 w-4" />{ts("removeMember")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )
          }
        />
      </Section>

      <Section title={t("invitations")} count={invitations.data?.length ?? 0}>
        <AdminTable
          columns={invitationColumns}
          rows={invitations.data ?? []}
          rowKey={(i) => i.id}
          loading={invitations.isLoading}
          error={invitations.isError}
          onRetry={() => invitations.refetch()}
          emptyMessage={t("invitationsEmpty")}
          rowActions={(i) => (
            <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setRevoking(i)}>
              <XCircle className="mr-1.5 h-4 w-4" aria-hidden />{ts("revoke")}
            </Button>
          )}
        />
      </Section>

      <Section
        title={t("budgets")}
        count={budgetTotal}
        action={budgetTotal > 5 ? (
          <Link href={`${routes.adminBudgets}?org=${org.id}`} className="text-xs text-primary hover:underline">{t("budgetsAll")}</Link>
        ) : undefined}
      >
        <AdminTable
          columns={budgetColumns}
          rows={budgets.data?.budgets ?? []}
          rowKey={(b) => b.id}
          loading={budgets.isLoading}
          error={budgets.isError}
          onRetry={() => budgets.refetch()}
          emptyMessage={t("budgetsEmpty")}
          onRowClick={(b) => router.push(routes.adminBudgetDetail(b.id))}
        />
      </Section>

      <AuditLogList targetType="organization" targetId={org.id} />

      {editing ? <EditOrgDialog org={org} onClose={() => setEditing(false)} /> : null}
      <AddOrgMemberDialog orgId={org.id} open={adding} onClose={() => setAdding(false)} />
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={ts("removeTitle")}
        description={removing ? ts("removeDescription", { name: removing.displayName, org: org.name }) : undefined}
        destructive
        confirmLabel={ts("removeMember")}
        cancelLabel={tc("cancel")}
        loading={removeMutation.isPending}
        onConfirm={() => {
          if (!removing) return;
          removeMutation.mutate(removing.userId, {
            onSuccess: () => {
              setRemoving(null);
              toast.success(ts("memberRemoved"));
            },
            onError: (err) => notifyAdminError(toast, err, ts("removeError")),
          });
        }}
      />
      <ConfirmDialog
        open={Boolean(promoting)}
        onOpenChange={(open) => !open && setPromoting(null)}
        title={ts("transferTitle")}
        description={promoting ? ts("transferDescription", { name: promoting.displayName, owner: owner.data?.displayName ?? "—" }) : undefined}
        confirmLabel={ts("makeOwner")}
        cancelLabel={tc("cancel")}
        loading={transferMutation.isPending}
        onConfirm={() => {
          if (!promoting) return;
          transferMutation.mutate(promoting.userId, {
            onSuccess: () => {
              setPromoting(null);
              toast.success(ts("transferred"));
            },
            onError: (err) => notifyAdminError(toast, err, ts("transferError")),
          });
        }}
      />
      <ConfirmDialog
        open={Boolean(revoking)}
        onOpenChange={(open) => !open && setRevoking(null)}
        title={ts("revokeTitle")}
        description={revoking ? ts("revokeDescription", { email: revoking.inviteeEmail }) : undefined}
        destructive
        confirmLabel={ts("revoke")}
        cancelLabel={tc("cancel")}
        loading={revokeMutation.isPending}
        onConfirm={() => {
          if (!revoking) return;
          revokeMutation.mutate(revoking.id, {
            onSuccess: () => {
              setRevoking(null);
              toast.success(ts("revoked"));
            },
            onError: (err) => notifyAdminError(toast, err, ts("revokeError")),
          });
        }}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("deleteTitle")}
        description={
          impact.data
            ? ts("deleteImpact", {
                budgets: impact.data.budgets,
                budgetMembers: impact.data.budgetMembers,
                members: impact.data.activeMembers,
                invitations: impact.data.pendingInvitations,
              })
            : t("deleteWarning", { budgets: budgetTotal, members: memberTotal })
        }
        destructive
        confirmLabel={t("delete")}
        cancelLabel={tc("cancel")}
        loadingLabel={tc("deleting")}
        loading={deleteMutation.isPending}
        requireText={org.name}
        requireTextLabel={t("deleteTypeToConfirm", { name: org.name })}
        onConfirm={() =>
          deleteMutation.mutate(org.id, {
            onSuccess: (res) => {
              if (res.cleanupFailed) toast.error(ts("cleanupFailed"));
              else toast.success(res.budgetsDeleted > 0 ? ts("deletedWithBudgets", { count: res.budgetsDeleted }) : t("deleteSuccess"));
              router.push(routes.adminOrgs);
            },
            onError: (err) => notifyAdminError(toast, err, t("deleteError")),
          })
        }
      />
    </div>
  );
}
