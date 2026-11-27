"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Building2, Pencil, Power, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { type AdminColumn, AdminTable } from "@/components/admin/admin-table";
import { EditOrgDialog } from "@/components/admin/org-dialogs";
import { PageHeader } from "@/components/layout/page-header";
import { StatusChip, TypeChip } from "@/components/philand/data-table";
import { PageErrorState } from "@/components/state/page-error-state";
import { PageLoadingState } from "@/components/state/page-loading-state";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { routes } from "@/constants/routes";
import { Link, useRouter } from "@/i18n/navigation";
import { adminErrorMessage } from "@/lib/admin/errors";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  useAdminBudgetsQuery,
  useAdminOrgQuery,
  useAdminUserQuery,
  useDeleteOrgMutation,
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

  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
            <dd><code className="text-xs">{org.id}</code></dd>
          </div>
        </dl>
      </Section>

      <Section title={t("members")} count={memberTotal}>
        <AdminTable
          columns={memberColumns}
          rows={members.data ?? []}
          rowKey={(m) => m.userId}
          loading={members.isLoading}
          error={members.isError}
          onRetry={() => members.refetch()}
          emptyMessage={t("membersEmpty")}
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

      {editing ? <EditOrgDialog org={org} onClose={() => setEditing(false)} /> : null}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("deleteTitle")}
        description={t("deleteWarning", { budgets: budgetTotal, members: memberTotal })}
        destructive
        confirmLabel={t("delete")}
        cancelLabel={tc("cancel")}
        loadingLabel={tc("deleting")}
        loading={deleteMutation.isPending}
        requireText={org.name}
        requireTextLabel={t("deleteTypeToConfirm", { name: org.name })}
        onConfirm={() =>
          deleteMutation.mutate(org.id, {
            onSuccess: () => {
              toast.success(t("deleteSuccess"));
              router.push(routes.adminOrgs);
            },
            onError: (err) => toast.error(adminErrorMessage(err, t("deleteError"))),
          })
        }
      />
    </div>
  );
}
