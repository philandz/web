"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { SelectNative } from "@/components/ui/select";
import { useAssignOrphanMutation, useHoldingsQuery, useOrphansQuery } from "@/modules/planner/hooks";
import type { Orphan } from "@/services/planner-service";
import type { OrgMember } from "@/types/identity";

const DAY = 86_400;

/**
 * Ownerless things left by members who left the org (ADR-0001 §5): owner/admin hand each one to a
 * member before its grace period ends; after that it is deleted. Hidden when there are none, or
 * when the planner module is off.
 */
export function OrphansSection({ orgId, members, now = Date.now() / 1000 }: { orgId: string; members: OrgMember[]; now?: number }) {
  const t = useTranslations("dashboard.organization.orphans");
  const { data } = useOrphansQuery(orgId);
  const orphans = data?.orphans ?? [];
  if (orphans.length === 0) return null;
  const active = members.filter((m) => m.status === "active");
  return (
    <section aria-labelledby="orphans-title" className="surface-panel ui-card rounded-2xl" data-testid="orphans-section">
      <div className="border-b border-border/60 px-5 py-4 md:px-6">
        <h2 id="orphans-title" className="text-base font-semibold text-foreground">
          {t("title", { count: orphans.length })}
        </h2>
        <p className="text-sm text-muted-foreground">{t("subtitle", { days: data?.graceDays ?? 30 })}</p>
      </div>
      <ul className="divide-y divide-border/40">
        {orphans.map((o) => (
          <OrphanRow key={`${o.kind}-${o.id}`} orgId={orgId} orphan={o} members={active} now={now} />
        ))}
      </ul>
    </section>
  );
}

function OrphanRow({ orgId, orphan, members, now }: { orgId: string; orphan: Orphan; members: OrgMember[]; now: number }) {
  const t = useTranslations("dashboard.organization.orphans");
  const toast = useToast();
  const assign = useAssignOrphanMutation(orgId);
  const [to, setTo] = useState(members[0]?.userId ?? "");
  const daysLeft = Math.max(0, Math.ceil((orphan.expires_at - now) / DAY));
  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3 md:px-6">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{orphan.title}</p>
        <p className="text-xs text-muted-foreground">
          {t(`kind.${orphan.kind}`)} · <span className={daysLeft <= 7 ? "text-bad" : undefined}>{t("daysLeft", { count: daysLeft })}</span>
        </p>
      </div>
      <SelectNative aria-label={`${t("assignTo")}: ${orphan.title}`} value={to} onValueChange={setTo} className="w-44">
        {members.map((m) => (
          <option key={m.userId} value={m.userId}>
            {m.displayName || m.email}
          </option>
        ))}
      </SelectNative>
      <Button
        size="sm"
        variant="outline"
        disabled={!to || assign.isPending}
        onClick={() =>
          assign.mutate(
            { kind: orphan.kind, id: orphan.id, userId: to },
            { onSuccess: () => toast.success(t("assigned")), onError: () => toast.error(t("assignError")) },
          )
        }
      >
        {t("assign")}
      </Button>
    </li>
  );
}

/**
 * Shown in the leave dialog: what the member is personally in charge of and what happens to it.
 * Nothing when they hold nothing, or the planner module is off.
 */
export function LeaveHoldingsWarning({ orgId }: { orgId: string }) {
  const t = useTranslations("dashboard.organization.orphans");
  const { data } = useHoldingsQuery(orgId);
  if (!data || data.open_tasks + data.dates + data.items === 0) return null;
  return (
    <div role="alert" className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-foreground" data-testid="leave-holdings">
      <p className="font-medium">{t("leaveTitle")}</p>
      <p className="mt-1 text-muted-foreground">
        {t("leaveBody", { tasks: data.open_tasks, dates: data.dates, items: data.items, days: data.grace_days })}
      </p>
    </div>
  );
}
