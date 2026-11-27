import { apiClient } from "@/lib/http/client";
import type { PageMeta } from "@/services/admin-service";

const BASE = "/api/admin";

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  /** Dotted action, e.g. "user.update". */
  action: string;
  method: string;
  path: string;
  targetType: string;
  targetId: string;
  statusCode: number;
  /** Sanitized JSON request body, or "". */
  payload: string;
  ip: string;
  userAgent: string;
  requestId: string;
  /** Unix ms. */
  createdAt: number;
}

export interface AuditLogParams {
  actorId?: string;
  /** "user" (any user.*) or an exact action like "user.delete". */
  action?: string;
  targetType?: string;
  targetId?: string;
  q?: string;
  /** Unix ms, inclusive. */
  from?: number;
  /** Unix ms, inclusive. */
  to?: number;
  page?: number;
  pageSize?: number;
}

export interface UserMembership {
  orgId: string;
  orgName: string;
  role: "owner" | "admin" | "member" | "";
  status: string;
  joinedAt: number;
  orgStatus: string;
}

interface RawAuditLog {
  id: string;
  actor_id: string;
  actor_email: string;
  action: string;
  method: string;
  path: string;
  target_type: string;
  target_id: string;
  status_code: number;
  payload: string;
  ip: string;
  user_agent: string;
  request_id: string;
  created_at: number;
}

interface RawMembership {
  org_id: string;
  org_name: string;
  role: string;
  status: string;
  joined_at: number;
  org_status: string;
}

export function mapAuditLog(raw: RawAuditLog): AuditLog {
  return {
    id: raw.id,
    actorId: raw.actor_id,
    actorEmail: raw.actor_email,
    action: raw.action,
    method: raw.method,
    path: raw.path,
    targetType: raw.target_type,
    targetId: raw.target_id,
    statusCode: raw.status_code,
    payload: raw.payload ?? "",
    ip: raw.ip ?? "",
    userAgent: raw.user_agent ?? "",
    requestId: raw.request_id ?? "",
    createdAt: raw.created_at,
  };
}

export function buildAuditQuery(params: AuditLogParams): string {
  const p = new URLSearchParams();
  if (params.actorId) p.set("actor_id", params.actorId);
  if (params.action) p.set("action", params.action);
  if (params.targetType) p.set("target_type", params.targetType);
  if (params.targetId) p.set("target_id", params.targetId);
  if (params.q) p.set("q", params.q);
  if (params.from) p.set("from", String(params.from));
  if (params.to) p.set("to", String(params.to));
  if (params.page) p.set("page", String(params.page));
  if (params.pageSize) p.set("page_size", String(params.pageSize));
  const qs = p.toString();
  return qs ? `?${qs}` : "";
}

function normalizeRole(role: string): UserMembership["role"] {
  return role === "owner" || role === "admin" || role === "member" ? role : "";
}

export const adminAuditService = {
  async listAuditLogs(params: AuditLogParams = {}): Promise<{ items: AuditLog[]; meta: PageMeta }> {
    const raw = await apiClient.get<{
      logs: RawAuditLog[];
      meta: { page: number; page_size: number; total_pages: number; total_rows: number };
    }>(`${BASE}/audit-logs${buildAuditQuery(params)}`);
    return {
      items: (raw.logs ?? []).map(mapAuditLog),
      meta: {
        page: raw.meta?.page ?? 1,
        pageSize: raw.meta?.page_size ?? 25,
        totalPages: raw.meta?.total_pages ?? 1,
        totalRows: raw.meta?.total_rows ?? 0,
      },
    };
  },

  async listUserMemberships(userId: string): Promise<UserMembership[]> {
    const raw = await apiClient.get<{ memberships: RawMembership[] }>(`${BASE}/users/${userId}/memberships`);
    return (raw.memberships ?? []).map((m) => ({
      orgId: m.org_id,
      orgName: m.org_name,
      role: normalizeRole(m.role),
      status: m.status,
      joinedAt: m.joined_at,
      orgStatus: m.org_status,
    }));
  },

  /** Re-confirm the admin's password; returns a token valid for 5 minutes. */
  async createStepUp(password: string): Promise<{ token: string; expiresAt: number }> {
    const raw = await apiClient.post<{ step_up_token: string; expires_at: number }>(`${BASE}/step-up`, { password });
    return { token: raw.step_up_token, expiresAt: raw.expires_at };
  },
};
