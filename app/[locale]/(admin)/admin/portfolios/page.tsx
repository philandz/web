"use client";

import { RefreshCw, TrendingUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { type AdminColumn, AdminTable } from "@/components/admin/admin-table";
import { FilterBar, SearchInput } from "@/components/admin/filter-bar";
import { OrgPicker } from "@/components/admin/org-picker";
import { useUrlState } from "@/components/admin/use-url-state";
import { PageHeader } from "@/components/layout/page-header";
import { StaggerItem } from "@/components/motion/stagger-item";
import { useToast } from "@/components/state/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { toPositiveInt } from "@/lib/admin/url-state";
import { formatDateTime } from "@/lib/format";
import { useAdminBudgetsQuery, useAdminOrgQuery, useRefreshPortfolioMutation } from "@/modules/admin/hooks";
import type { Budget } from "@/services/budget-service";

const SPEC = { q: "", org: "", page: "1", size: "20" } as const;

function OrgName({ orgId }: { orgId: string }) {
  const org = useAdminOrgQuery(orgId);
  if (org.data) return <span className="text-muted-foreground">{org.data.name}</span>;
  return <span className="font-mono text-xs text-muted-foreground">{orgId.slice(0, 8)}</span>;
}

function RefreshButton({ budgetId }: { budgetId: string }) {
  const t = useTranslations("admin.portfolios");
  const toast = useToast();
  const mutation = useRefreshPortfolioMutation();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={mutation.isPending}
      onClick={() =>
        mutation.mutate(budgetId, {
          onSuccess: () => toast.success(t("refreshSuccess")),
          onError: () => toast.error(t("refreshError")),
        })
      }
    >
      <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${mutation.isPending ? "animate-spin" : ""}`} />
      {mutation.isPending ? t("refreshing") : t("refresh")}
    </Button>
  );
}

export default function AdminPortfoliosPage() {
  const t = useTranslations("admin.portfolios");
  const locale = useLocale();
  const router = useRouter();
  const { values, update, reset } = useUrlState(SPEC);

  const page = toPositiveInt(values.page, 1);
  const pageSize = toPositiveInt(values.size, 20);
  const query = useAdminBudgetsQuery({
    budgetType: "invest",
    orgId: values.org || undefined,
    nameSearch: values.q || undefined,
    page,
    pageSize,
  });

  const total = query.data?.total ?? 0;
  const meta = { page, pageSize, totalRows: total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };

  const columns: AdminColumn<Budget>[] = [
    { key: "budget", header: t("column.budget"), cell: (b) => <span className="font-medium text-foreground">{b.name}</span> },
    { key: "org", header: t("column.org"), cell: (b) => <OrgName orgId={b.orgId} /> },
    { key: "assets", header: t("column.assets"), cell: (b) => <span className="tabular-nums text-muted-foreground">{b.assetCount}</span> },
    {
      key: "updated",
      header: t("column.lastRefresh"),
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
          icon={<TrendingUp className="h-5 w-5" />}
          actions={<Badge className="bg-highlight text-foreground">{t("total", { count: total })}</Badge>}
        />
      </StaggerItem>

      <StaggerItem delay={40}>
        <FilterBar hasFilters={Boolean(values.q || values.org)} onClear={reset}>
          <SearchInput value={values.q} onChange={(q) => update({ q })} placeholder={t("searchPlaceholder")} className="min-w-[200px] flex-1" />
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
          onRowClick={(b) => router.push(routes.adminPortfolioDetail(b.id))}
          rowActions={(b) => <RefreshButton budgetId={b.id} />}
        />
      </StaggerItem>
    </div>
  );
}
