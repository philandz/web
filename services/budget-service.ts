import { apiClient } from "@/lib/http/client";
import { normalizeEnumLabel, type EnumLabelSpec } from "@/lib/enum-label";

const BASE = "/api/budget";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type BudgetType = "standard" | "saving" | "debt" | "invest" | "sharing";
export type BudgetRole = "owner" | "manager" | "contributor" | "viewer";

export interface Budget {
  id: string;
  orgId: string;
  name: string;
  type: BudgetType;
  currency: string;
  myRole: BudgetRole;
  envelopeLimit: number;
  burnRatePct: number;
  currentSpend: number;
  memberCount: number;
  totalCurrentValue: number;
  assetCount: number;
  createdAt: number;
  updatedAt: number;
  is_private?: boolean;
  /** active | archived | closed */
  status?: string;
  /** 1..28: the day a budget period starts */
  periodStartDay: number;
  timezone: string;
}

export interface BudgetMember {
  budgetId: string;
  userId: string;
  displayName: string;
  email: string;
  avatar: string | null;
  role: BudgetRole;
}

export interface EnvelopeLimit {
  budgetId: string;
  monthlyLimit: number;
  currentSpend: number;
  burnRatePct: number;
  limitExceeded: boolean;
}

export type RolloverPolicy = "reset" | "carry_forward";

export interface BudgetTemplate {
  id: string;
  name: string;
  description: string;
  type: BudgetType;
}

export interface BudgetListParams {
  orgId: string;
  q?: string;
  type?: BudgetType;
  role?: BudgetRole;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  totalPages: number;
  totalRows: number;
}

export interface PagedBudgets {
  items: Budget[];
  meta: PageMeta;
}

export interface AdminBudgetListParams {
  orgId?: string;
  budgetType?: BudgetType;
  nameSearch?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminBudgetListResult {
  budgets: Budget[];
  total: number;
}

// ---------------------------------------------------------------------------
// Raw response shapes

interface RawMember {
  budget_id: string;
  user_id: string;
  display_name: string;
  email: string;
  avatar: string | null;
  role: number | string;
}

interface RawEnvelope {
  budget_id: string;
  monthly_limit: number;
  current_spend: number;
  burn_rate_pct: number;
  limit_exceeded: boolean;
}

interface RawTemplate {
  id: string;
  name: string;
  description: string;
  budget_type: string;
}

interface RawBase {
  id: string;
  created_at?: number;
  updated_at?: number;
}

interface RawPageMeta {
  page: number;
  page_size: number;
  total_pages: number;
  total_rows: number;
}

interface RawBudget {
  id?: string;
  base?: RawBase;
  org_id: string;
  name: string;
  budget_type: number | string;
  currency: string;
  my_role: number | string;
  envelope_limit?: number;
  current_spend?: number;
  burn_rate_pct?: number;
  member_count?: number;
  created_at?: number;
  updated_at?: number;
  is_private?: boolean;
  status?: string;
  period_start_day?: number;
  timezone?: string;
}

// ---------------------------------------------------------------------------
// Converters
// ---------------------------------------------------------------------------

const ROLLOVER_POLICY_SPEC: EnumLabelSpec<RolloverPolicy> = {
  numeric: { 1: "reset", 2: "carry_forward" },
  labels: ["reset", "carry_forward"],
  fallback: "reset",
};

/** Accepts numeric codes, canonical labels, Rust variant names and protobuf enum names. */
export function toRolloverPolicy(v: number | string): RolloverPolicy {
  return normalizeEnumLabel(v, ROLLOVER_POLICY_SPEC);
}

const BUDGET_TYPE_SPEC: EnumLabelSpec<BudgetType> = {
  numeric: { 1: "standard", 2: "saving", 3: "debt", 4: "invest", 5: "sharing" },
  labels: ["standard", "saving", "debt", "invest", "sharing"],
  fallback: "standard",
};

const BUDGET_ROLE_SPEC: EnumLabelSpec<BudgetRole> = {
  numeric: { 1: "owner", 2: "manager", 3: "contributor", 4: "viewer" },
  labels: ["owner", "manager", "contributor", "viewer"],
  fallback: "viewer",
};

/** Accepts numeric codes, canonical labels, Rust variant names and protobuf enum names. */
export function toBudgetType(v: number | string): BudgetType {
  return normalizeEnumLabel(v, BUDGET_TYPE_SPEC);
}

/** Accepts numeric codes, canonical labels, Rust variant names and protobuf enum names. */
export function toBudgetRole(v: number | string): BudgetRole {
  return normalizeEnumLabel(v, BUDGET_ROLE_SPEC);
}

function mapBudget(raw: RawBudget): Budget {
  return {
    id: raw.id ?? raw.base?.id ?? "",
    orgId: raw.org_id,
    name: raw.name,
    type: toBudgetType(raw.budget_type),
    currency: raw.currency,
    myRole: toBudgetRole(raw.my_role),
    envelopeLimit: raw.envelope_limit ?? 0,
    currentSpend: raw.current_spend ?? 0,
    burnRatePct: raw.burn_rate_pct ?? 0,
    memberCount: raw.member_count ?? 0,
    totalCurrentValue: (raw as any).total_current_value ?? 0,
    assetCount: (raw as any).asset_count ?? 0,
    createdAt: raw.created_at ?? raw.base?.created_at ?? 0,
    updatedAt: raw.updated_at ?? raw.base?.updated_at ?? 0,
    is_private: raw.is_private ?? false,
    status: raw.status || "active",
    periodStartDay: raw.period_start_day || 1,
    timezone: raw.timezone || "Asia/Ho_Chi_Minh",
  };
}

function mapMember(raw: RawMember): BudgetMember {
  return {
    budgetId: raw.budget_id,
    userId: raw.user_id,
    displayName: raw.display_name,
    email: raw.email,
    avatar: raw.avatar ?? null,
    role: toBudgetRole(raw.role),
  };
}

function mapEnvelope(raw: RawEnvelope): EnvelopeLimit {
  return {
    budgetId: raw.budget_id,
    monthlyLimit: raw.monthly_limit,
    currentSpend: raw.current_spend,
    burnRatePct: raw.burn_rate_pct,
    limitExceeded: raw.limit_exceeded,
  };
}

function mapTemplate(raw: RawTemplate): BudgetTemplate {
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description ?? "",
    type: toBudgetType(raw.budget_type),
  };
}

function buildQuery(params: Omit<BudgetListParams, "orgId"> & { orgId?: string }): string {
  const p = new URLSearchParams();
  if (params.orgId)    p.set("org_id", params.orgId);
  if (params.q)        p.set("q", params.q);
  if (params.type)     p.set("type", params.type);
  if (params.role)     p.set("role", params.role);
  if (params.sortBy)   p.set("sort_by", params.sortBy);
  if (params.sortDir)  p.set("sort_dir", params.sortDir);
  if (params.page)     p.set("page", String(params.page));
  if (params.pageSize) p.set("page_size", String(params.pageSize));
  const qs = p.toString();
  return qs ? `?${qs}` : "";
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export const budgetService = {
  // Budget CRUD
  async listBudgets(params: BudgetListParams): Promise<PagedBudgets> {
    const raw = await apiClient.get<{ budgets: RawBudget[]; meta: RawPageMeta }>(
      `${BASE}/budgets${buildQuery(params)}`
    );
    return {
      items: (raw.budgets ?? []).map(mapBudget),
      meta: raw.meta
        ? {
            page: raw.meta.page,
            pageSize: raw.meta.page_size,
            totalPages: raw.meta.total_pages,
            totalRows: raw.meta.total_rows,
          }
        : { page: 1, pageSize: 20, totalPages: 0, totalRows: 0 },
    };
  },

  /**
   * Super-admin: list every budget across every org. Backend enforces
   * super_admin user_type; non-admin callers receive 403.
   */
  async listBudgetsAdmin(params: AdminBudgetListParams = {}): Promise<AdminBudgetListResult> {
    const search: string[] = [];
    if (params.orgId) search.push(`org_id=${encodeURIComponent(params.orgId)}`);
    if (params.budgetType) search.push(`budget_type=${encodeURIComponent(params.budgetType)}`);
    if (params.nameSearch) search.push(`name_search=${encodeURIComponent(params.nameSearch)}`);
    if (params.page) search.push(`page=${params.page}`);
    if (params.pageSize) search.push(`page_size=${params.pageSize}`);
    const qs = search.length ? `?${search.join("&")}` : "";
    const raw = await apiClient.get<{ budgets: RawBudget[]; total: number }>(
      `${BASE}/budgets/admin${qs}`
    );
    return {
      budgets: (raw.budgets ?? []).map(mapBudget),
      total: raw.total ?? 0
    };
  },

  async getBudget(budgetId: string): Promise<Budget> {
    const raw = await apiClient.get<RawBudget>(
      `${BASE}/budgets/${budgetId}`
    );
    return mapBudget(raw);
  },

  async createBudget(input: {
    orgId: string;
    name: string;
    type: BudgetType;
    currency?: string;
    templateId?: string;
    locale?: string;
    expectedIncome?: number;
    periodStartDay?: number;
    timezone?: string;
  }): Promise<Budget> {
    const raw = await apiClient.post<RawBudget | { budget: RawBudget }>(`${BASE}/budgets`, {
      org_id: input.orgId,
      name: input.name,
      budget_type: input.type,
      currency: input.currency ?? "VND",
      template_id: input.templateId ?? "",
      locale: input.locale,
      expected_income: input.expectedIncome,
      period_start_day: input.periodStartDay,
      timezone: input.timezone,
    });
    // The gateway wraps the new budget ({ budget: … }); unwrapped, its id read as "".
    return mapBudget("budget" in raw && raw.budget ? raw.budget : (raw as RawBudget));
  },

  async updateBudget(
    budgetId: string,
    input: {
      name?: string;
      type?: BudgetType;
      is_private?: boolean;
      periodStartDay?: number;
      timezone?: string;
    }
  ): Promise<Budget> {
    const raw = await apiClient.patch<RawBudget | { budget: RawBudget }>(
      `${BASE}/budgets/${budgetId}`,
      {
        name: input.name,
        budget_type: input.type,
        is_private: input.is_private,
        period_start_day: input.periodStartDay,
        timezone: input.timezone,
      }
    );
    return mapBudget("budget" in raw && raw.budget ? raw.budget : (raw as RawBudget));
  },

  async deleteBudget(budgetId: string): Promise<void> {
    await apiClient.request(`${BASE}/budgets/${budgetId}`, { method: "DELETE" });
  },

  async forceCloseBudget(budgetId: string): Promise<Budget> {
    const raw = await apiClient.post<RawBudget>(
      `${BASE}/budgets/${budgetId}/force-close`,
      {}
    );
    return mapBudget(raw);
  },

  // Members
  async listMembers(budgetId: string): Promise<BudgetMember[]> {
    const raw = await apiClient.get<{ members: RawMember[] }>(
      `${BASE}/budgets/${budgetId}/members`
    );
    return (raw.members ?? []).map(mapMember);
  },

  async addMember(
    budgetId: string,
    input: { userId: string; role: BudgetRole }
  ): Promise<BudgetMember> {
    const raw = await apiClient.post<{ member: RawMember }>(
      `${BASE}/budgets/${budgetId}/members`,
      { user_id: input.userId, role: input.role }
    );
    return mapMember(raw.member);
  },

  async updateMemberRole(
    budgetId: string,
    userId: string,
    role: BudgetRole
  ): Promise<BudgetMember> {
    const raw = await apiClient.patch<{ member: RawMember }>(
      `${BASE}/budgets/${budgetId}/members/${userId}/role`,
      { role }
    );
    return mapMember(raw.member);
  },

  async removeMember(budgetId: string, userId: string): Promise<void> {
    await apiClient.request(`${BASE}/budgets/${budgetId}/members/${userId}`, {
      method: "DELETE",
    });
  },

  // Envelope limit
  async setEnvelope(budgetId: string, monthlyLimit: number): Promise<EnvelopeLimit> {
    const raw = await apiClient.request<RawEnvelope>(
      `${BASE}/budgets/${budgetId}/envelope-limit`,
      { method: "PUT", body: { monthly_limit: monthlyLimit } }
    );
    return mapEnvelope(raw);
  },

  async getBurnRate(budgetId: string): Promise<EnvelopeLimit> {
    const raw = await apiClient.get<RawEnvelope>(
      `${BASE}/budgets/${budgetId}/burn-rate`
    );
    return mapEnvelope(raw);
  },

  // Rollover policy
  async setRollover(budgetId: string, policy: RolloverPolicy): Promise<void> {
    await apiClient.request(`${BASE}/budgets/${budgetId}/rollover`, {
      method: "PUT",
      body: { policy },
    });
  },

  async getRollover(budgetId: string): Promise<RolloverPolicy> {
    const raw = await apiClient.get<{ policy: number | string }>(
      `${BASE}/budgets/${budgetId}/rollover`
    );
    return normalizeEnumLabel(raw.policy, ROLLOVER_POLICY_SPEC);
  },

  // Templates
  async listTemplates(): Promise<BudgetTemplate[]> {
    const raw = await apiClient.get<{ templates: RawTemplate[] }>(
      `${BASE}/templates`
    );
    return (raw.templates ?? []).map(mapTemplate);
  },
};
