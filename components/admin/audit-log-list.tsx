"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { AuditLogDetailSheet } from "@/components/admin/audit-log-detail-sheet";
import { AuditStatusChip, useAuditActionLabel } from "@/components/admin/audit-action";
import { RelativeTime } from "@/components/admin/relative-time";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { routes } from "@/constants/routes";
import { useAuditLogsQuery } from "@/modules/admin/hooks";
import type { AuditLog } from "@/services/admin-audit-service";

interface AuditLogListProps {
  targetType: string;
  targetId: string;
  limit?: number;
}

/** The latest admin changes to one object (a user, an organization), with a link to the full log. */
export function AuditLogList({ targetType, targetId, limit = 5 }: AuditLogListProps) {
  const t = useTranslations("admin.audit");
  const actionLabel = useAuditActionLabel();
  const [open, setOpen] = useState<AuditLog | null>(null);
  const query = useAuditLogsQuery({ targetType, targetId, page: 1, pageSize: limit }, { enabled: Boolean(targetId) });
  const items = query.data?.items ?? [];
  const total = query.data?.meta.totalRows ?? 0;
  const fullHref = `${routes.adminAudit}?type=${encodeURIComponent(targetType)}&target=${encodeURIComponent(targetId)}`;

  return (
    <section aria-labelledby={`audit-${targetId}`} className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 id={`audit-${targetId}`} className="text-sm font-semibold text-foreground">
          {t("recent")}
        </h3>
        {total > 0 ? (
          <Link href={fullHref} className="text-xs font-medium text-primary hover:underline">
            {t("viewAll")} ({total})
          </Link>
        ) : null}
      </div>
      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ) : query.isError ? (
        <button type="button" onClick={() => query.refetch()} className="text-sm text-destructive hover:underline">
          {t("loadError")}
        </button>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("emptyForTarget")}</p>
      ) : (
        <ul className="divide-y divide-border/40 rounded-lg border border-border/60">
          {items.map((log) => (
            <li key={log.id}>
              <button
                type="button"
                onClick={() => setOpen(log)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50 focus:outline-none focus-visible:bg-muted/50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">{actionLabel(log.action)}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {log.actorEmail} · <RelativeTime value={log.createdAt} />
                  </span>
                </span>
                <AuditStatusChip status={log.statusCode} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <AuditLogDetailSheet log={open} onClose={() => setOpen(null)} />
    </section>
  );
}
