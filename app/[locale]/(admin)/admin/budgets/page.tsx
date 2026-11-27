"use client";

import { Wallet } from "lucide-react";
import { useTranslations } from "next-intl";

import { type AdminColumn, AdminTable } from "@/components/admin/admin-table";
import { FilterBar, SearchInput } from "@/components/admin/filter-bar";
import { OrgPicker } from "@/components/admin/org-picker";
import { useUrlState } from "@/components/admin/use-url-state";
import { PageHeader } from "@/components/layout/page-header";
import { StaggerItem } from "@/components/motion/stagger-item";
import { Badge } from "@/components/ui/badge";
import { SelectNative } from "@/components/ui/select";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { toPositiveInt } from "@/lib/admin/url-state";
import { cn } from "@/lib/utils";
import { useAdminBudgetsQuery, useAdminOrgQuery } from "@/modules/admin/hooks";
import type { Budget, BudgetType } from "@/services/budget-service";

const BUDGET_TYPES: BudgetType[] = ["standard", "saving", "debt", "invest", "sharing"];
const SPEC = { q: "", org: "", type: "", page: "1", size: "20" } as const;

const cap = (s: string) => `${s[0].toUpperCase()}${s.slice(1)}`;

/** Organization name for a row; each distinct id is fetched once and cached. */
function OrgName({ orgId }: { orgId: string }) {
  const org = useAdminOrgQuery(orgId);
  if (org.data) return <span className="text-muted-foreground">{org.data.name}</span>;
  return <span className="font-mono text-xs text-muted-foreground">{orgId.slice(0, 8)}</span>;
}

export default function AdminBudgetsPage() {
  const t = useTranslations("admin.budgets");
  const tBudget = useTranslations("budget");
  const router = useRouter();
  const { values, update, reset } = useUrlState(SPEC);

  const page = toPositiveInt(values.page, 1);
  const pageSize = toPositiveInt(values.size, 20);
  const query = useAdminBudgetsQuery({
    orgId: values.org || undefined,
    budgetType: (values.type || undefined) as BudgetType | undefined,
    nameSearch: values.q || undefined,
    page,
    pageSize,
  });

  const total = query.data?.total ?? 0;
  const meta = { page, pageSize, totalRows: total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
  const hasFilters = Boolean(values.q || values.org || values.type);

  const columns: AdminColumn<Budget>[] = [
    { key: "name", header: t("column.name"), cell: (b) => <span className="font-medium text-foreground">{b.name}</span> },
    { key: "org", header: t("column.org"), cell: (b) => <OrgName orgId={b.orgId} /> },
    {
      key: "type",
      header: t("column.type"),
      cell: (b) => <Badge variant="outline">{tBudget(`type${cap(b.type)}`, { defaultValue: b.type })}</Badge>,
    },
    { key: "currency", header: t("column.currency"), cell: (b) => <span className="font-mono text-xs text-muted-foreground">{b.currency}</span> },
    { key: "envelope", header: t("column.envelope"), cell: (b) => <span className="tabular-nums">{b.envelopeLimit.toLocaleString()}</span> },
    { key: "members", header: t("column.members"), cell: (b) => <span className="tabular-nums">{b.memberCount}</span> },
    {
      key: "role",
      header: t("column.role"),
      cell: (b) => (
        <span
          className={cn(
            "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
            b.myRole === "owner" && "bg-primary/10 text-primary",
            b.myRole === "manager" && "bg-amber-500/10 text-amber-700 dark:text-amber-400",
            b.myRole === "contributor" && "bg-muted text-foreground",
            b.myRole === "viewer" && "bg-muted text-muted-foreground",
          )}
        >
          {tBudget(`role${cap(b.myRole)}`, { defaultValue: b.myRole })}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <StaggerItem delay={0}>
        <PageHeader
          title={t("title")}
          description={t("subtitle")}
          eyebrow={t("badge")}
          icon={<Wallet className="h-5 w-5" />}
          actions={<Badge className="bg-highlight text-slate-900">{t("total", { count: total })}</Badge>}
        />
      </StaggerItem>

      <StaggerItem delay={40}>
        <FilterBar hasFilters={hasFilters} onClear={reset}>
          <SearchInput value={values.q} onChange={(q) => update({ q })} placeholder={t("filter.namePlaceholder")} className="min-w-[200px] flex-1" />
          <OrgPicker value={values.org} onChange={(org) => update({ org })} />
          <SelectNative value={values.type} onValueChange={(type) => update({ type })} aria-label={t("filter.type")} className="w-48">
            <option value="">{t("filter.allTypes")}</option>
            {BUDGET_TYPES.map((bt) => (
              <option key={bt} value={bt}>{tBudget(`type${cap(bt)}`, { defaultValue: bt })}</option>
            ))}
          </SelectNative>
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
          onRowClick={(b) => router.push(routes.adminBudgetDetail(b.id))}
        />
      </StaggerItem>
    </div>
  );
}
