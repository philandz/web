"use client";

import { useState } from "react";
import { Building2, MoreHorizontal, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { type AdminColumn, AdminTable } from "@/components/admin/admin-table";
import { FilterBar, SearchInput } from "@/components/admin/filter-bar";
import { CreateOrgDialog, EditOrgDialog } from "@/components/admin/org-dialogs";
import { useUrlState } from "@/components/admin/use-url-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusChip } from "@/components/philand/data-table";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SelectNative } from "@/components/ui/select";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { adminErrorMessage } from "@/lib/admin/errors";
import { toPositiveInt } from "@/lib/admin/url-state";
import { formatDate } from "@/lib/format";
import { useAdminOrgsQuery, useAdminUsersByIds, useDeleteOrgMutation, useUpdateOrgMutation } from "@/modules/admin/hooks";
import type { AdminOrg } from "@/services/admin-service";

const SPEC = { q: "", status: "", sort: "created_at", dir: "desc", page: "1", size: "20", new: "" } as const;

export default function AdminOrganizationsPage() {
  const t = useTranslations("admin.orgs");
  const tc = useTranslations("admin.common");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const { values, update, reset } = useUrlState(SPEC);

  const dir = values.dir === "asc" ? "asc" : "desc";
  const query = useAdminOrgsQuery({
    q: values.q || undefined,
    status: values.status || undefined,
    sortBy: values.sort,
    sortDir: dir,
    page: toPositiveInt(values.page, 1),
    pageSize: toPositiveInt(values.size, 20),
  });
  const rows = query.data?.items ?? [];
  const owners = useAdminUsersByIds(rows.map((o) => o.ownerId));

  const [editing, setEditing] = useState<AdminOrg | null>(null);
  const [deleting, setDeleting] = useState<AdminOrg | null>(null);
  const updateMutation = useUpdateOrgMutation();
  const deleteMutation = useDeleteOrgMutation();

  const showCreate = values.new === "1";
  const setShowCreate = (open: boolean) => update({ new: open ? "1" : "" });

  const hasFilters = Boolean(values.q || values.status);

  function toggleStatus(org: AdminOrg) {
    const next = org.status === "active" ? "disabled" : "active";
    updateMutation.mutate(
      { orgId: org.id, input: { status: next } },
      {
        onSuccess: () => toast.success(next === "disabled" ? t("disableSuccess") : t("enableSuccess")),
        onError: () => toast.error(t("statusError")),
      },
    );
  }

  const columns: AdminColumn<AdminOrg>[] = [
    { key: "name", header: t("name"), sortKey: "name", cell: (o) => <span className="font-medium text-foreground">{o.name}</span> },
    {
      key: "owner",
      header: t("owner"),
      cell: (o) => {
        const info = owners.get(o.ownerId);
        if (!info || info.loading) return <span className="text-muted-foreground">…</span>;
        if (info.missing || !info.user) return <span className="text-muted-foreground">{t("ownerUnknown")}</span>;
        return (
          <span className="block min-w-0">
            <span className="block truncate text-foreground">{info.user.displayName}</span>
            <span className="block truncate text-xs text-muted-foreground">{info.user.email}</span>
          </span>
        );
      },
    },
    {
      key: "status",
      header: t("status"),
      sortKey: "status",
      cell: (o) => <StatusChip value={o.status} label={o.status === "active" ? t("statusActive") : t("statusDisabled")} />,
    },
    {
      key: "created",
      header: t("createdAt"),
      sortKey: "created_at",
      cell: (o) => <span className="text-muted-foreground">{o.createdAt ? formatDate(o.createdAt, locale) : "—"}</span>,
    },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      <PageHeader
        title={t("pageTitle")}
        description={t("pageSubtitle")}
        icon={<Building2 className="h-5 w-5" />}
        actions={(
          <Button size="sm" onClick={() => setShowCreate(true)} className="shrink-0 self-start sm:self-auto">
            <Plus className="mr-1.5 h-4 w-4" />{t("create")}
          </Button>
        )}
      />

      <FilterBar hasFilters={hasFilters} onClear={reset}>
        <SearchInput value={values.q} onChange={(q) => update({ q })} placeholder={t("searchPlaceholder")} className="min-w-[200px] flex-1" />
        <SelectNative value={values.status} onValueChange={(status) => update({ status })} aria-label={t("status")} className="w-52">
          <option value="">{t("allStatuses")}</option>
          <option value="active">{t("statusActive")}</option>
          <option value="disabled">{t("statusDisabled")}</option>
        </SelectNative>
      </FilterBar>

      <AdminTable
        columns={columns}
        rows={rows}
        rowKey={(o) => o.id}
        loading={query.isLoading}
        error={query.isError}
        onRetry={() => query.refetch()}
        emptyMessage={t("empty")}
        sort={{ key: values.sort, dir }}
        onSort={(key) => update({ sort: key, dir: values.sort === key && dir === "asc" ? "desc" : "asc" })}
        meta={query.data?.meta}
        onPage={(p) => update({ page: String(p) })}
        onPageSize={(s) => update({ size: String(s), page: "1" })}
        onRowClick={(o) => router.push(routes.adminOrgDetail(o.id))}
        rowActions={(o) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={tc("actions")}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditing(o)}><Pencil className="mr-2 h-4 w-4" />{t("edit")}</DropdownMenuItem>
              <DropdownMenuItem onClick={() => toggleStatus(o)}>
                <Power className="mr-2 h-4 w-4" />{o.status === "active" ? t("disable") : t("enable")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={() => setDeleting(o)}><Trash2 className="mr-2 h-4 w-4" />{t("delete")}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      <CreateOrgDialog open={showCreate} onClose={() => setShowCreate(false)} />
      {editing ? <EditOrgDialog org={editing} onClose={() => setEditing(null)} /> : null}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t("deleteTitle")}
        description={t("deleteDescription")}
        destructive
        confirmLabel={t("delete")}
        cancelLabel={tc("cancel")}
        loadingLabel={tc("deleting")}
        loading={deleteMutation.isPending}
        requireText={deleting?.name}
        requireTextLabel={deleting ? t("deleteTypeToConfirm", { name: deleting.name }) : undefined}
        onConfirm={() => {
          if (!deleting) return;
          deleteMutation.mutate(deleting.id, {
            onSuccess: () => {
              setDeleting(null);
              toast.success(t("deleteSuccess"));
            },
            onError: (err) => toast.error(adminErrorMessage(err, t("deleteError"))),
          });
        }}
      />
    </div>
  );
}
