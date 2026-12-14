import { apiClient } from "@/lib/http/client";

/** Notes API (`/api/notes`, Life OS M7). Field names follow the proto. */
const BASE = "/api/notes";
const org = (orgId: string) => `${BASE}/orgs/${encodeURIComponent(orgId)}`;
const enc = encodeURIComponent;

export const LINK_KINDS = ["task", "date", "project", "event", "budget", "habit"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

export interface NoteLink {
  kind: LinkKind;
  ref_id: string;
}

export interface Note {
  id: string;
  org_id: string;
  title: string;
  /** Empty in lists. */
  body: string;
  excerpt: string;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  links: NoteLink[];
  created_by: string;
  updated_by: string;
  created_at: number;
  updated_at: number;
  version: number;
}

export interface NoteInput {
  title: string;
  body: string;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  links: NoteLink[];
}

export interface NoteVersion {
  version: number;
  title: string;
  body: string;
  tags: string[];
  created_by: string;
  created_at: number;
  size: number;
}

export interface NoteQuery {
  q?: string;
  tag?: string;
  linkKind?: LinkKind;
  linkId?: string;
  includeArchived?: boolean;
  limit?: number;
}

export function normalizeNote(n: Partial<Note>): Note {
  return {
    id: n.id ?? "",
    org_id: n.org_id ?? "",
    title: n.title ?? "",
    body: n.body ?? "",
    excerpt: n.excerpt ?? "",
    tags: n.tags ?? [],
    pinned: n.pinned ?? false,
    archived: n.archived ?? false,
    links: n.links ?? [],
    created_by: n.created_by ?? "",
    updated_by: n.updated_by ?? "",
    created_at: n.created_at ?? 0,
    updated_at: n.updated_at ?? 0,
    version: n.version ?? 0,
  };
}

export const notesService = {
  async list(orgId: string, q: NoteQuery = {}): Promise<Note[]> {
    const qs = new URLSearchParams();
    if (q.q) qs.set("q", q.q);
    if (q.tag) qs.set("tag", q.tag);
    if (q.linkKind && q.linkId) {
      qs.set("link_kind", q.linkKind);
      qs.set("link_id", q.linkId);
    }
    if (q.includeArchived) qs.set("include_archived", "true");
    if (q.limit) qs.set("limit", String(q.limit));
    const res = await apiClient.get<{ notes?: Note[] }>(`${org(orgId)}/notes?${qs}`);
    return (res.notes ?? []).map(normalizeNote);
  },
  get: (id: string) => apiClient.get<Note>(`${BASE}/notes/${enc(id)}`).then(normalizeNote),
  create: (orgId: string, input: NoteInput) => apiClient.post<Note>(`${org(orgId)}/notes`, input).then(normalizeNote),
  /** `expectedVersion` 0 overwrites whatever is there (after a conflict, on purpose). */
  update: (id: string, input: NoteInput, expectedVersion: number) =>
    apiClient
      .put<Note>(`${BASE}/notes/${enc(id)}`, { note: input, expected_version: expectedVersion })
      .then(normalizeNote),
  remove: (id: string) => apiClient.request<{ deleted: boolean }>(`${BASE}/notes/${enc(id)}`, { method: "DELETE" }),
  async versions(id: string): Promise<NoteVersion[]> {
    const res = await apiClient.get<{ versions?: NoteVersion[] }>(`${BASE}/notes/${enc(id)}/versions`);
    return res.versions ?? [];
  },
  version: (id: string, version: number) =>
    apiClient.get<NoteVersion>(`${BASE}/notes/${enc(id)}/versions/${version}`),
  restore: (id: string, version: number, expectedVersion: number) =>
    apiClient
      .post<Note>(`${BASE}/notes/${enc(id)}/versions/${version}/restore`, { expected_version: expectedVersion })
      .then(normalizeNote),
  async tags(orgId: string): Promise<{ tag: string; count: number }[]> {
    const res = await apiClient.get<{ tags?: { tag: string; count: number }[] }>(`${org(orgId)}/tags`);
    return res.tags ?? [];
  },
};
