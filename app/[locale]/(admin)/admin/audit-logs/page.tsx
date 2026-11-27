"use client";

import { useState } from "react";
import { ScrollText } from "lucide-react";
import { useTranslations } from "next-intl";

import { AuditLogDetailSheet } from "@/components/admin/audit-log-detail-sheet";
import { AuditStatusChip, useAuditActionLabel } from "@/components/admin/audit-action";
import { type AdminColumn, AdminTable } from "@/components/admin/admin-table";
import { IdWithCopy } from "@/components/admin/copy-button";
import { FilterBar, SearchInput } from "@/components/admin/filter-bar";
import { RelativeTime } from "@/components/admin/relative-time";
import { useUrlState } from "@/components/admin/use-url-state";
import { PageHeader } from "@/components/layout/page-header";
import { SelectNative } from "@/components/ui/select";
import { auditRangeFrom } from "@/lib/admin/audit";
import { toPositiveInt } from "@/lib/admin/url-state";
import { useAuditLogsQuery } from "@/modules/admin/hooks";
import type { AuditLog } from "@/services/admin-audit-service";

const SPEC = { q: "", type: "", range: "", actor: "", target: "", page: "1", size: "20" } as const;
const TYPES = ["user", "organization", "settings", "broadcast", "budget", "admin"] as const;
const RANGES = ["1d", "7d", "30d", "90d"] as const;

export default function AdminAuditLogsPage() {
  const t = useTranslations("admin.audit");
  const actionLabel = useAuditActionLabel();
  const { values, update, reset } = useUrlState(SPEC);
  const [open, setOpen] = useState<AuditLog | null>(null);

  const page = toPositiveInt(values.page, 1);
  const pageSize = toPositiveInt(values.size, 20);
  // Recomputed per render on purpose: "last 7 days" should mean up to now.
  const from = auditRangeFrom(values.range);
  const query = useAuditLogsQuery({
    q: values.q || undefined,
    targetType: values.type || undefined,
    targetId: values.target || undefined,
    actorId: values.actor || undefined,
    from: from ? Math.floor(from / 60_000) * 60_000 : undefined,
    page,
    pageSize,
  });

  const hasFilters = Boolean(values.q || values.type || values.range || values.actor || values.target);

  const columns: AdminColumn<AuditLog>[] = [
    {
      key: "time",
      header: t("time"),
      cell: (l) => <RelativeTime value={l.createdAt} className="whitespace-nowrap text-muted-foreground" />,
      className: "w-36",
    },
    {
      key: "actor",
      header: t("actor"),
      cell: (l) => <span className="text-foreground">{l.actorEmail || l.actorId}</span>,
    },
    {
      key: "action",
      header: t("action"),
      cell: (l) => <span className="font-medium text-foreground">{actionLabel(l.action)}</span>,
    },
    {
      key: "target",
      header: t("target"),
      cell: (l) => (
        <span className="flex min-w-0 flex-col">
          <span className="text-xs text-muted-foreground">
            {t.has(`types.${l.targetType}`) ? t(`types.${l.targetType}`) : l.targetType || "—"}
          </span>
          {l.targetId ? <IdWithCopy id={l.targetId} short /> : null}
        </span>
      ),
    },
    { key: "result", header: t("result"), cell: (l) => <AuditStatusChip status={l.statusCode} />, className: "w-24 whitespace-nowrap" },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      <PageHeader title={t("pageTitle")} description={t("pageSubtitle")} icon={<ScrollText className="h-5 w-5" />} />

      <FilterBar hasFilters={hasFilters} onClear={reset}>
        <SearchInput value={values.q} onChange={(q) => update({ q })} placeholder={t("searchPlaceholder")} className="min-w-[220px] flex-1" />
        <SelectNative value={values.type} onValueChange={(type) => update({ type, target: "" })} aria-label={t("target")} className="w-44">
          <option value="">{t("allTypes")}</option>
          {TYPES.map((k) => (
            <option key={k} value={k}>
              {t(`types.${k}`)}
            </option>
          ))}
        </SelectNative>
        <SelectNative value={values.range} onValueChange={(range) => update({ range })} aria-label={t("time")} className="w-40">
          <option value="">{t("allRanges")}</option>
          {RANGES.map((k) => (
            <option key={k} value={k}>
              {t(`ranges.${k}`)}
            </option>
          ))}
        </SelectNative>
      </FilterBar>

      {values.actor || values.target ? (
        <div className="flex flex-wrap gap-2 text-xs">
          {values.actor ? (
            <button type="button" onClick={() => update({ actor: "" })} className="rounded-full border border-border bg-muted px-2.5 py-1 text-foreground hover:bg-muted/70">
              {t("actor")}: <code>{values.actor.slice(0, 8)}…</code> ×
            </button>
          ) : null}
          {values.target ? (
            <button type="button" onClick={() => update({ target: "" })} className="rounded-full border border-border bg-muted px-2.5 py-1 text-foreground hover:bg-muted/70">
              {t("target")}: <code>{values.target.slice(0, 8)}…</code> ×
            </button>
          ) : null}
        </div>
      ) : null}

      <AdminTable
        columns={columns}
        rows={query.data?.items ?? []}
        rowKey={(l) => l.id}
        loading={query.isLoading}
        error={query.isError}
        onRetry={() => query.refetch()}
        emptyMessage={t("empty")}
        meta={query.data?.meta}
        onPage={(p) => update({ page: String(p) })}
        onPageSize={(s) => update({ size: String(s), page: "1" })}
        onRowClick={setOpen}
      />

      <AuditLogDetailSheet
        log={open}
        onClose={() => setOpen(null)}
        onFilterActor={(actor) => {
          setOpen(null);
          update({ actor });
        }}
        onFilterTarget={(type, target) => {
          setOpen(null);
          update({ type, target });
        }}
      />
    </div>
  );
}
