"use client";

import { useState } from "react";
import { MoreHorizontal, Pencil, Plus, Power, Trash2, UserCog2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { CreateUserDialog, EditUserDialog } from "@/components/admin/user-dialogs";
import { UserDetailSheet } from "@/components/admin/user-detail-sheet";
import { type AdminColumn, AdminTable } from "@/components/admin/admin-table";
import { FilterBar, SearchInput } from "@/components/admin/filter-bar";
import { useUrlState } from "@/components/admin/use-url-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusChip, TypeChip } from "@/components/philand/data-table";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SelectNative } from "@/components/ui/select";
import { formatDate } from "@/lib/format";
import { toPositiveInt } from "@/lib/admin/url-state";
import { useAuthStore } from "@/lib/auth-store";
import { useAdminUserQuery, useAdminUsersQuery, useDeleteUserMutation, useUpdateUserMutation } from "@/modules/admin/hooks";
import { RelativeTime } from "@/components/admin/relative-time";
import { notifyAdminError } from "@/lib/admin/errors";
import type { AdminUser } from "@/services/admin-service";

const SPEC = { q: "", type: "", status: "", sort: "created_at", dir: "desc", page: "1", size: "20", new: "", user: "" } as const;

export default function AdminUsersPage() {
  const t = useTranslations("admin.users");
  const tc = useTranslations("admin.common");
  const locale = useLocale();
  const toast = useToast();
  const selfId = useAuthStore((s) => s.profile?.id);
  const { values, update, reset } = useUrlState(SPEC);

  const page = toPositiveInt(values.page, 1);
  const pageSize = toPositiveInt(values.size, 20);
  const dir = values.dir === "asc" ? "asc" : "desc";
  const query = useAdminUsersQuery({
    q: values.q || undefined,
    userType: values.type || undefined,
    status: values.status || undefined,
    sortBy: values.sort,
    sortDir: dir,
    page,
    pageSize,
  });

  // The open detail lives in the URL (?user=<id>) so links from the audit log land on it.
  const detailId = values.user;
  const listed = query.data?.items.find((u) => u.id === detailId);
  const fetched = useAdminUserQuery(detailId && !listed ? detailId : undefined);
  const detail: AdminUser | null = detailId ? listed ?? fetched.data ?? null : null;
  const setDetail = (u: AdminUser | null) => update({ user: u?.id ?? "" });
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const updateMutation = useUpdateUserMutation();
  const deleteMutation = useDeleteUserMutation();

  const showCreate = values.new === "1";
  const setShowCreate = (open: boolean) => update({ new: open ? "1" : "" });

  const hasFilters = Boolean(values.q || values.type || values.status);

  function toggleStatus(user: AdminUser) {
    const next = user.status === "active" ? "disabled" : "active";
    updateMutation.mutate(
      { userId: user.id, input: { status: next } },
      {
        onSuccess: () => {
          toast.success(next === "disabled" ? t("disableSuccess") : t("enableSuccess"));
        },
        onError: (err) => notifyAdminError(toast, err, t("statusError")),
      },
    );
  }

  function onSort(key: string) {
    update({ sort: key, dir: values.sort === key && dir === "asc" ? "desc" : "asc" });
  }

  const columns: AdminColumn<AdminUser>[] = [
    {
      key: "name",
      header: t("displayName"),
      sortKey: "display_name",
      cell: (u) => (
        <span className="font-medium text-foreground">
          {u.displayName}
          {u.id === selfId ? <span className="ml-2 text-xs font-normal text-muted-foreground">({t("you")})</span> : null}
        </span>
      ),
    },
    { key: "email", header: t("email"), sortKey: "email", cell: (u) => <span className="text-muted-foreground">{u.email}</span> },
    {
      key: "type",
      header: t("userType"),
      sortKey: "user_type",
      cell: (u) => <TypeChip value={u.userType} label={u.userType === "super_admin" ? t("typeSuperAdminShort") : t("typeNormal")} />,
    },
    {
      key: "status",
      header: t("status"),
      sortKey: "status",
      cell: (u) => <StatusChip value={u.status} label={u.status === "active" ? t("statusActive") : t("statusDisabled")} />,
    },
    {
      key: "lastLogin",
      header: t("lastLogin"),
      sortKey: "last_login_at",
      cell: (u) => <RelativeTime value={u.lastLoginAt} fallback={t("never")} className="whitespace-nowrap text-muted-foreground" />,
    },
    {
      key: "created",
      header: t("createdAt"),
      sortKey: "created_at",
      cell: (u) => <span className="text-muted-foreground">{u.createdAt ? formatDate(u.createdAt, locale) : "—"}</span>,
    },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      <PageHeader
        title={t("pageTitle")}
        description={t("pageSubtitle")}
        icon={<UserCog2 className="h-5 w-5" />}
        actions={(
          <Button size="sm" onClick={() => setShowCreate(true)} className="shrink-0 self-start sm:self-auto">
            <Plus className="mr-1.5 h-4 w-4" />{t("create")}
          </Button>
        )}
      />

      <FilterBar hasFilters={hasFilters} onClear={reset}>
        <SearchInput value={values.q} onChange={(q) => update({ q })} placeholder={t("searchPlaceholder")} className="min-w-[200px] flex-1" />
        <SelectNative value={values.type} onValueChange={(type) => update({ type })} aria-label={t("userType")} className="w-44">
          <option value="">{t("allTypes")}</option>
          <option value="normal">{t("typeNormal")}</option>
          <option value="super_admin">{t("typeSuperAdmin")}</option>
        </SelectNative>
        <SelectNative value={values.status} onValueChange={(status) => update({ status })} aria-label={t("status")} className="w-52">
          <option value="">{t("allStatuses")}</option>
          <option value="active">{t("statusActive")}</option>
          <option value="disabled">{t("statusDisabled")}</option>
        </SelectNative>
      </FilterBar>

      <AdminTable
        columns={columns}
        rows={query.data?.items ?? []}
        rowKey={(u) => u.id}
        loading={query.isLoading}
        error={query.isError}
        onRetry={() => query.refetch()}
        emptyMessage={t("empty")}
        sort={{ key: values.sort, dir }}
        onSort={onSort}
        meta={query.data?.meta}
        onPage={(p) => update({ page: String(p) })}
        onPageSize={(s) => update({ size: String(s), page: "1" })}
        onRowClick={setDetail}
        rowActions={(u) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={t("detailTitle")}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditing(u)}><Pencil className="mr-2 h-4 w-4" />{t("edit")}</DropdownMenuItem>
              <DropdownMenuItem disabled={u.id === selfId} onClick={() => toggleStatus(u)}>
                <Power className="mr-2 h-4 w-4" />{u.status === "active" ? t("disable") : t("enable")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled={u.id === selfId} className="text-destructive" onClick={() => setDeleting(u)}>
                <Trash2 className="mr-2 h-4 w-4" />{t("delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      <CreateUserDialog open={showCreate} onClose={() => setShowCreate(false)} />
      {editing ? (
        <EditUserDialog
          user={editing}
          isSelf={editing.id === selfId}
          onClose={() => {
            setEditing(null);
            setDetail(null);
          }}
        />
      ) : null}
      <UserDetailSheet
        user={detail}
        isSelf={detail?.id === selfId}
        busy={updateMutation.isPending}
        onClose={() => setDetail(null)}
        onEdit={(u) => setEditing(u)}
        onToggleStatus={toggleStatus}
        onDelete={(u) => setDeleting(u)}
      />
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
        requireText={deleting?.email}
        requireTextLabel={deleting ? t("deleteTypeToConfirm", { email: deleting.email }) : undefined}
        onConfirm={() => {
          if (!deleting) return;
          deleteMutation.mutate(deleting.id, {
            onSuccess: () => {
              setDeleting(null);
              setDetail(null);
              toast.success(t("deleteSuccess"));
            },
            onError: (err) => notifyAdminError(toast, err, t("deleteError")),
          });
        }}
      />
    </div>
  );
}
