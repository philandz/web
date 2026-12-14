"use client";

import { ExternalLink, Filter } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { AuditStatusChip, useAuditActionLabel } from "@/components/admin/audit-action";
import { IdWithCopy } from "@/components/admin/copy-button";
import { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetClose, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Link } from "@/i18n/navigation";
import { auditTargetHref, formatAuditPayload } from "@/lib/admin/audit";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AuditLog } from "@/services/admin-audit-service";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem,1fr] items-start gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children}</dd>
    </div>
  );
}

interface AuditLogDetailSheetProps {
  log: AuditLog | null;
  onClose: () => void;
  /** Narrow the list to this admin / object (only on the full audit page). */
  onFilterActor?: (actorId: string) => void;
  onFilterTarget?: (targetType: string, targetId: string) => void;
}

/** One audit row in full: who, what, where from, and the (sanitized) data that was sent. */
export function AuditLogDetailSheet({ log, onClose, onFilterActor, onFilterTarget }: AuditLogDetailSheetProps) {
  const t = useTranslations("admin.audit");
  const locale = useLocale();
  const actionLabel = useAuditActionLabel();
  const payload = log ? formatAuditPayload(log.payload) : null;
  const href = log ? auditTargetHref(log) : null;

  return (
    <Sheet open={Boolean(log)} onOpenChange={(open) => !open && onClose()}>
      {log ? (
        <SheetContent aria-label={t("detailTitle")}>
          <SheetHeader>
            <SheetTitle>{t("detailTitle")}</SheetTitle>
            <SheetClose onClose={onClose} />
          </SheetHeader>
          <SheetBody>
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-lg font-semibold text-foreground">{actionLabel(log.action)}</p>
                <p className="text-sm text-muted-foreground">{formatDateTime(log.createdAt, locale)}</p>
              </div>
              <AuditStatusChip status={log.statusCode} />
            </div>
            <dl className="divide-y divide-border/40">
              <Row label={t("actor")}>
                <span className="block">{log.actorEmail || log.actorId}</span>
                <IdWithCopy id={log.actorId} short />
              </Row>
              <Row label={t("target")}>
                {log.targetType ? <span className="block">{t.has(`types.${log.targetType}`) ? t(`types.${log.targetType}`) : log.targetType}</span> : null}
                <IdWithCopy id={log.targetId} short />
              </Row>
              <Row label={t("request")}>
                <code className="break-all text-xs">
                  {log.method} {log.path}
                </code>
              </Row>
              <Row label={t("ip")}>{log.ip || "—"}</Row>
              <Row label={t("userAgent")}>
                <span className="text-xs text-muted-foreground">{log.userAgent || "—"}</span>
              </Row>
              <Row label={t("requestId")}>
                <IdWithCopy id={log.requestId} short />
              </Row>
            </dl>
            <div className="mt-4 space-y-1.5">
              <p className="text-sm font-medium text-foreground">{t("payload")}</p>
              {payload ? (
                <pre className="max-h-72 overflow-auto rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed text-foreground">
                  {payload}
                </pre>
              ) : (
                <p className="text-sm text-muted-foreground">{t("noPayload")}</p>
              )}
              <p className="text-xs text-muted-foreground">{t("redactedNote")}</p>
            </div>
          </SheetBody>
          <SheetFooter className="flex-wrap justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {onFilterActor && log.actorId ? (
                <Button variant="outline" size="sm" onClick={() => onFilterActor(log.actorId)}>
                  <Filter className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  {t("filterByActor")}
                </Button>
              ) : null}
              {onFilterTarget && log.targetId ? (
                <Button variant="outline" size="sm" onClick={() => onFilterTarget(log.targetType, log.targetId)}>
                  <Filter className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  {t("filterByTarget")}
                </Button>
              ) : null}
            </div>
            {href ? (
              <Link href={href} className={cn(buttonVariants({ size: "sm" }))} onClick={onClose}>
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                {t("openTarget")}
              </Link>
            ) : null}
          </SheetFooter>
        </SheetContent>
      ) : null}
    </Sheet>
  );
}
