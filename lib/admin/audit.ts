import { routes } from "@/constants/routes";
import type { AuditLog } from "@/services/admin-audit-service";

/** i18n key under `admin.audit.actions` for an action, e.g. "user.update" → "user_update". */
export function auditActionKey(action: string): string {
  return action.replace(/\./g, "_").replace(/-/g, "_");
}

/** Admin page for the object an audit row is about, when there is one. */
export function auditTargetHref(log: Pick<AuditLog, "targetType" | "targetId" | "action">): string | null {
  if (!log.targetId || log.action.endsWith(".delete")) return null;
  switch (log.targetType) {
    case "user":
      return `${routes.adminUsers}?user=${encodeURIComponent(log.targetId)}`;
    case "organization":
      return routes.adminOrgDetail(log.targetId);
    case "budget":
      return routes.adminBudgetDetail(log.targetId);
    case "settings":
      return routes.adminSettings;
    case "broadcast":
      return routes.adminNotifications;
    default:
      return null;
  }
}

/** Pretty-printed payload, or null when empty or not JSON. */
export function formatAuditPayload(payload: string): string | null {
  if (!payload) return null;
  try {
    const parsed: unknown = JSON.parse(payload);
    if (parsed && typeof parsed === "object" && Object.keys(parsed as object).length === 0) return null;
    return JSON.stringify(parsed, null, 2);
  } catch {
    return payload;
  }
}

export type AuditRange = "" | "1d" | "7d" | "30d" | "90d";

const RANGE_DAYS: Record<Exclude<AuditRange, "">, number> = { "1d": 1, "7d": 7, "30d": 30, "90d": 90 };

/** Lower bound (unix ms) for a preset range, or undefined for "all time". */
export function auditRangeFrom(range: string, now: number = Date.now()): number | undefined {
  const days = RANGE_DAYS[range as Exclude<AuditRange, "">];
  return days ? now - days * 24 * 60 * 60 * 1000 : undefined;
}

/** Tone for the result chip: success, client refusal, or server failure. */
export function auditStatusTone(status: number): "success" | "warning" | "danger" {
  if (status >= 200 && status < 300) return "success";
  if (status >= 400 && status < 500) return "warning";
  return "danger";
}
