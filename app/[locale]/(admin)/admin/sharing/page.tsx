"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { type AdminColumn, AdminTable } from "@/components/admin/admin-table";
import { FilterBar, SearchInput } from "@/components/admin/filter-bar";
import { OrgPicker } from "@/components/admin/org-picker";
import { SharingDetailSheet } from "@/components/admin/sharing-detail-sheet";
import { useUrlState } from "@/components/admin/use-url-state";
import { PageHeader } from "@/components/layout/page-header";
import { StaggerItem } from "@/components/motion/stagger-item";
import { Badge } from "@/components/ui/badge";
import { toPositiveInt } from "@/lib/admin/url-state";
import { formatDateTime } from "@/lib/format";
import { useAdminBudgetsQuery, useAdminOrgQuery } from "@/modules/admin/hooks";
import type { Budget } from "@/services/budget-service";

const SPEC = { q: "", org: "", page: "1", size: "20" } as const;

function OrgName({ orgId }: { orgId: string }) {
  const org = useAdminOrgQuery(orgId);
  if (org.data) return <span className="text-muted-foreground">{org.data.name}</span>;
  return <span className="font-mono text-xs text-muted-foreground">{orgId.slice(0, 8)}</span>;
}

export default function AdminSharingPage() {
  const t = useTranslations("admin.sharing");
  const locale = useLocale();
  const { values, update, reset } = useUrlState(SPEC);
  const [selected, setSelected] = useState<Budget | null>(null);

  const page = toPositiveInt(values.page, 1);
  const pageSize = toPositiveInt(values.size, 20);
  const query = useAdminBudgetsQuery({
    budgetType: "sharing",
    orgId: values.org || undefined,
    nameSearch: values.q || undefined,
    page,
    pageSize,
  });

  const total = query.data?.total ?? 0;
  const meta = { page, pageSize, totalRows: total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };

  const columns: AdminColumn<Budget>[] = [
    { key: "name", header: t("column.name"), cell: (b) => <span className="font-medium text-foreground">{b.name}</span> },
    { key: "org", header: t("column.org"), cell: (b) => <OrgName orgId={b.orgId} /> },
    {
      key: "members",
      header: t("column.members"),
      cell: (b) => (
        <span className="inline-flex items-center gap-1 tabular-nums text-muted-foreground">
          <Users className="h-3.5 w-3.5" aria-hidden />
          {b.memberCount}
        </span>
      ),
    },
    {
      key: "last",
      header: t("column.lastActivity"),
      cell: (b) => <span className="text-muted-foreground">{b.updatedAt ? formatDateTime(b.updatedAt, locale) : "—"}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <StaggerItem delay={0}>
        <PageHeader
          title={t("title")}
          description={t("subtitle")}
          eyebrow={t("badge")}
          icon={<Users className="h-5 w-5" />}
          actions={<Badge className="bg-highlight text-foreground">{t("total", { count: total })}</Badge>}
        />
      </StaggerItem>

      <StaggerItem delay={40}>
        <FilterBar hasFilters={Boolean(values.q || values.org)} onClear={reset}>
          <SearchInput value={values.q} onChange={(q) => update({ q })} placeholder={t("filter.namePlaceholder")} className="min-w-[200px] flex-1" />
          <OrgPicker value={values.org} onChange={(org) => update({ org })} />
        </FilterBar>
      </StaggerItem>

      <StaggerItem delay={80}>
        <AdminTable
          columns={columns}
          rows={query.data?.budgets ?? []}
          rowKey={(b) => b.id}
          loading={query.isLoading}
          error={query.isError}
          onRetry={() => query.refetch()}
          emptyMessage={t("emptyTitle")}
          meta={meta}
          onPage={(p) => update({ page: String(p) })}
          onPageSize={(s) => update({ size: String(s), page: "1" })}
          onRowClick={setSelected}
        />
      </StaggerItem>

      <SharingDetailSheet budget={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
