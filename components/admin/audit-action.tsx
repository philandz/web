"use client";

import { useTranslations } from "next-intl";

import { auditActionKey, auditStatusTone } from "@/lib/admin/audit";
import { cn } from "@/lib/utils";

/** Human label for an audit action, falling back to the raw action name. */
export function useAuditActionLabel() {
  const t = useTranslations("admin.audit.actions");
  return (action: string) => {
    const key = auditActionKey(action);
    return t.has(key) ? t(key) : action;
  };
}

const TONES = {
  success: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25",
  warning: "bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/25",
  danger: "bg-red-500/12 text-red-500 border-red-500/25",
} as const;

export function AuditStatusChip({ status }: { status: number }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold leading-none",
        TONES[auditStatusTone(status)],
      )}
    >
      {status}
    </span>
  );
}
