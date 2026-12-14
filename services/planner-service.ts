import { apiClient } from "@/lib/http/client";

/** Planner API (`/api/planner`, Life OS M2). Field names follow the proto (snake_case). */
const BASE = "/api/planner";

export const DATE_KINDS = [
  "birthday",
  "death_anniversary",
  "anniversary",
  "holiday",
  "document_expiry",
  "contract",
  "warranty",
  "payment",
  "maturity",
  "domain",
  "other",
] as const;
export type DateKind = (typeof DATE_KINDS)[number];

export interface LunarDay {
  year: number;
  month: number;
  day: number;
  is_leap: boolean;
}

export interface Occurrence {
  date_id: string;
  title: string;
  kind: DateKind;
  calendar: "solar" | "lunar";
  date: string;
  lunar?: LunarDay | null;
  years: number;
  days_until: number;
  in_leap_month: boolean;
}

export interface ImportantDate {
  id: string;
  org_id: string;
  title: string;
  kind: DateKind;
  calendar: "solar" | "lunar";
  solar_date: string;
  lunar?: LunarDay | null;
  repeat: "none" | "yearly";
  leap_policy: "normal" | "include_leap";
  note: string;
  contact_id: string;
  budget_id: string;
  category_id: string;
  remind_days_before: number[];
  assignee_user_id: string;
  created_by: string;
  created_at: number;
  updated_at: number;
  next?: Occurrence | null;
}

export interface ImportantDateInput {
  title: string;
  kind: DateKind;
  calendar: "solar" | "lunar";
  solar_date?: string;
  lunar?: LunarDay;
  repeat: "none" | "yearly";
  leap_policy?: "normal" | "include_leap";
  note?: string;
  contact_id?: string;
  budget_id?: string;
  category_id?: string;
  remind_days_before: number[];
  assignee_user_id?: string;
}

export interface Contact {
  id: string;
  org_id: string;
  name: string;
  relation: string;
  phone: string;
  email: string;
  note: string;
  created_by: string;
  created_at: number;
  updated_at: number;
}

export interface ContactInput {
  name: string;
  relation?: string;
  phone?: string;
  email?: string;
  note?: string;
}

const org = (id: string) => `${BASE}/orgs/${encodeURIComponent(id)}`;

export const plannerService = {
  async listDates(orgId: string, params: { kind?: string; q?: string } = {}): Promise<ImportantDate[]> {
    const qs = new URLSearchParams();
    if (params.kind) qs.set("kind", params.kind);
    if (params.q) qs.set("q", params.q);
    const suffix = qs.toString() ? `?${qs}` : "";
    const res = await apiClient.get<{ dates?: ImportantDate[] }>(`${org(orgId)}/dates${suffix}`);
    return res.dates ?? [];
  },
  createDate: (orgId: string, input: ImportantDateInput) =>
    apiClient.post<ImportantDate>(`${org(orgId)}/dates`, input),
  updateDate: (id: string, input: ImportantDateInput) =>
    apiClient.put<ImportantDate>(`${BASE}/dates/${encodeURIComponent(id)}`, input),
  deleteDate: (id: string) =>
    apiClient.request<{ deleted: boolean }>(`${BASE}/dates/${encodeURIComponent(id)}`, { method: "DELETE" }),
  async listOccurrences(orgId: string, from: string, to: string): Promise<Occurrence[]> {
    const res = await apiClient.get<{ occurrences?: Occurrence[] }>(
      `${org(orgId)}/occurrences?from=${from}&to=${to}`,
    );
    return res.occurrences ?? [];
  },
  async listContacts(orgId: string): Promise<Contact[]> {
    const res = await apiClient.get<{ contacts?: Contact[] }>(`${org(orgId)}/contacts`);
    return res.contacts ?? [];
  },
  createContact: (orgId: string, input: ContactInput) =>
    apiClient.post<Contact>(`${org(orgId)}/contacts`, input),
  updateContact: (id: string, input: ContactInput) =>
    apiClient.put<Contact>(`${BASE}/contacts/${encodeURIComponent(id)}`, input),
  deleteContact: (id: string) =>
    apiClient.request<{ deleted: boolean }>(`${BASE}/contacts/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

// ---------------------------------------------------------------------------
// Tasks and projects (Life OS M3)
// ---------------------------------------------------------------------------

export type TaskView = "inbox" | "today" | "upcoming" | "project" | "done" | "all" | "date";

export interface Task {
  id: string;
  org_id: string;
  project_id: string;
  parent_id: string;
  title: string;
  note: string;
  status: "open" | "done";
  priority: 0 | 1 | 2 | 3;
  due_date: string;
  due_time: string;
  tz: string;
  repeat: string;
  estimate_minutes: number;
  date_id: string;
  budget_id: string;
  assignee_user_id: string;
  remind_days_before: number[];
  sort_order: number;
  completed_at: number;
  completed_by: string;
  created_by: string;
  created_at: number;
  updated_at: number;
  subtask_count: number;
  subtask_done: number;
}

export interface TaskInput {
  title: string;
  note?: string;
  project_id?: string;
  parent_id?: string;
  priority?: number;
  due_date?: string;
  due_time?: string;
  repeat?: string;
  estimate_minutes?: number;
  date_id?: string;
  budget_id?: string;
  assignee_user_id?: string;
  remind_days_before?: number[];
}

export interface Project {
  id: string;
  org_id: string;
  name: string;
  color: string;
  note: string;
  budget_id: string;
  archived: boolean;
  open_count: number;
  done_count: number;
  created_by: string;
  created_at: number;
  updated_at: number;
}

export interface ProjectInput {
  name: string;
  color?: string;
  note?: string;
  budget_id?: string;
  archived?: boolean;
}

export interface TaskQuery {
  view?: TaskView;
  projectId?: string;
  parentId?: string;
  dateId?: string;
}

export const taskService = {
  get: (id: string) => apiClient.get<Task>(`${BASE}/tasks/${encodeURIComponent(id)}`),
  async list(orgId: string, q: TaskQuery): Promise<Task[]> {
    const qs = new URLSearchParams();
    if (q.view) qs.set("view", q.view);
    if (q.projectId) qs.set("project_id", q.projectId);
    if (q.parentId) qs.set("parent_id", q.parentId);
    if (q.dateId) qs.set("date_id", q.dateId);
    const res = await apiClient.get<{ tasks?: Task[] }>(`${org(orgId)}/tasks?${qs}`);
    return res.tasks ?? [];
  },
  create: (orgId: string, input: TaskInput) => apiClient.post<Task>(`${org(orgId)}/tasks`, input),
  update: (id: string, input: TaskInput) => apiClient.put<Task>(`${BASE}/tasks/${encodeURIComponent(id)}`, input),
  complete: (id: string, done: boolean) =>
    apiClient.post<{ task?: Task; next?: Task | null }>(`${BASE}/tasks/${encodeURIComponent(id)}/complete`, { done }),
  remove: (id: string) =>
    apiClient.request<{ deleted: boolean }>(`${BASE}/tasks/${encodeURIComponent(id)}`, { method: "DELETE" }),
  reorder: (orgId: string, taskIds: string[]) =>
    apiClient.post<{ updated: number }>(`${org(orgId)}/tasks/reorder`, { task_ids: taskIds }),
  async listProjects(orgId: string, includeArchived = false): Promise<Project[]> {
    const res = await apiClient.get<{ projects?: Project[] }>(
      `${org(orgId)}/projects${includeArchived ? "?include_archived=true" : ""}`,
    );
    return res.projects ?? [];
  },
  createProject: (orgId: string, input: ProjectInput) => apiClient.post<Project>(`${org(orgId)}/projects`, input),
  updateProject: (id: string, input: ProjectInput) =>
    apiClient.put<Project>(`${BASE}/projects/${encodeURIComponent(id)}`, input),
  removeProject: (id: string) =>
    apiClient.request<{ deleted: boolean }>(`${BASE}/projects/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

// ---------------------------------------------------------------------------
// Calendar (Life OS M4)
// ---------------------------------------------------------------------------

export interface Calendar {
  id: string;
  org_id: string;
  name: string;
  color: string;
  is_default: boolean;
  created_by: string;
  created_at: number;
  updated_at: number;
}

export interface CalendarEvent {
  id: string;
  org_id: string;
  calendar_id: string;
  title: string;
  note: string;
  location: string;
  all_day: boolean;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  tz: string;
  repeat: string;
  repeat_until: string;
  created_by: string;
  created_at: number;
  updated_at: number;
}

export interface EventInput {
  calendar_id?: string;
  title: string;
  note?: string;
  location?: string;
  all_day: boolean;
  start_date: string;
  end_date?: string;
  start_time?: string;
  end_time?: string;
  repeat?: string;
  repeat_until?: string;
}

export type EventScope = "all" | "this" | "following";

export interface AgendaItem {
  kind: "event" | "task" | "date";
  id: string;
  occurrence_date: string;
  title: string;
  calendar_id: string;
  color: string;
  all_day: boolean;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  repeating: boolean;
  done: boolean;
  date_kind: string;
  location: string;
  is_exception: boolean;
}

export interface IcsToken {
  id: string;
  org_id: string;
  label: string;
  created_at: number;
  last_used_at: number;
}

export const calendarService = {
  async listCalendars(orgId: string): Promise<Calendar[]> {
    const res = await apiClient.get<{ calendars?: Calendar[] }>(`${org(orgId)}/calendars`);
    return res.calendars ?? [];
  },
  createCalendar: (orgId: string, input: { name: string; color: string }) =>
    apiClient.post<Calendar>(`${org(orgId)}/calendars`, input),
  updateCalendar: (id: string, input: { name: string; color: string }) =>
    apiClient.put<Calendar>(`${BASE}/calendars/${encodeURIComponent(id)}`, input),
  deleteCalendar: (id: string) =>
    apiClient.request<{ deleted: boolean }>(`${BASE}/calendars/${encodeURIComponent(id)}`, { method: "DELETE" }),
  getEvent: (id: string) => apiClient.get<CalendarEvent>(`${BASE}/events/${encodeURIComponent(id)}`),
  createEvent: (orgId: string, input: EventInput) => apiClient.post<CalendarEvent>(`${org(orgId)}/events`, input),
  updateEvent: (id: string, input: EventInput, scope: EventScope = "all", occurrenceDate = "") =>
    apiClient.put<CalendarEvent>(`${BASE}/events/${encodeURIComponent(id)}`, {
      event: input,
      scope,
      occurrence_date: occurrenceDate,
    }),
  deleteEvent: (id: string, scope: EventScope = "all", occurrenceDate = "") =>
    apiClient.request<{ deleted: boolean }>(
      `${BASE}/events/${encodeURIComponent(id)}?scope=${scope}&occurrence_date=${occurrenceDate}`,
      { method: "DELETE" },
    ),
  async agenda(orgId: string, from: string, to: string): Promise<AgendaItem[]> {
    const res = await apiClient.get<{ items?: AgendaItem[] }>(`${org(orgId)}/agenda?from=${from}&to=${to}`);
    return res.items ?? [];
  },
  async listIcsTokens(orgId: string): Promise<IcsToken[]> {
    const res = await apiClient.get<{ tokens?: IcsToken[] }>(`${org(orgId)}/ics-tokens`);
    return res.tokens ?? [];
  },
  createIcsToken: (orgId: string, label: string) =>
    apiClient.post<{ info?: IcsToken; token: string }>(`${org(orgId)}/ics-tokens`, { label }),
  revokeIcsToken: (id: string) =>
    apiClient.request<{ revoked: boolean }>(`${BASE}/ics-tokens/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

/** Absolute feed URL for calendar apps (they call the gateway directly, without a login). */
export function icsFeedUrl(token: string, apiBase: string): string {
  return `${apiBase.replace(/\/$/, "")}${BASE}/ics/${token}.ics`;
}

// ---------------------------------------------------------------------------
// Inventory (Life OS M7.4)
// ---------------------------------------------------------------------------

export const ITEM_CATEGORIES = ["electronics", "appliance", "vehicle", "furniture", "document", "other"] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export interface InventoryItem {
  id: string;
  org_id: string;
  name: string;
  category: ItemCategory;
  location: string;
  purchase_date: string;
  price: number;
  currency: string;
  warranty_until: string;
  warranty_date_id: string;
  maintenance_repeat: string;
  maintenance_task_id: string;
  maintenance_due: string;
  budget_id: string;
  entry_id: string;
  note: string;
  created_by: string;
  created_at: number;
  updated_at: number;
}

export interface ItemInput {
  name: string;
  category: ItemCategory;
  location: string;
  purchase_date: string;
  price: number;
  currency: string;
  warranty_until: string;
  maintenance_repeat: string;
  /** First maintenance; "" keeps the current schedule (or today for a new rule). */
  maintenance_start: string;
  budget_id: string;
  entry_id: string;
  note: string;
}

export const itemService = {
  async list(orgId: string, q = "", category = ""): Promise<InventoryItem[]> {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (category) qs.set("category", category);
    const res = await apiClient.get<{ items?: InventoryItem[] }>(`${org(orgId)}/items?${qs}`);
    return res.items ?? [];
  },
  create: (orgId: string, input: ItemInput) => apiClient.post<InventoryItem>(`${org(orgId)}/items`, input),
  update: (id: string, input: ItemInput) => apiClient.put<InventoryItem>(`${BASE}/items/${encodeURIComponent(id)}`, input),
  remove: (id: string) =>
    apiClient.request<{ deleted: boolean }>(`${BASE}/items/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

// ── Members who leave (ADR-0001 §5) ──────────────────────────────────────────

export interface Holdings {
  open_tasks: number;
  dates: number;
  items: number;
  grace_days: number;
}

export type OrphanKind = "task" | "date" | "item";

export interface Orphan {
  kind: OrphanKind;
  id: string;
  title: string;
  orphaned_from: string;
  orphaned_at: number;
  expires_at: number;
}

export const orphanService = {
  /** What the caller would leave behind in the org. */
  async myHoldings(orgId: string): Promise<Holdings> {
    const h = await apiClient.get<Partial<Holdings>>(`${org(orgId)}/me/holdings`);
    return { open_tasks: h.open_tasks ?? 0, dates: h.dates ?? 0, items: h.items ?? 0, grace_days: h.grace_days ?? 30 };
  },
  async list(orgId: string): Promise<{ orphans: Orphan[]; graceDays: number }> {
    const res = await apiClient.get<{ orphans?: Orphan[]; grace_days?: number }>(`${org(orgId)}/orphans`);
    return { orphans: res.orphans ?? [], graceDays: res.grace_days ?? 30 };
  },
  assign: (orgId: string, kind: OrphanKind, id: string, userId: string) =>
    apiClient.post<{ assigned: boolean }>(`${org(orgId)}/orphans/assign`, { kind, id, user_id: userId }),
};
