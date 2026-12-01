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
