import { apiClient } from "@/lib/http/client";

/** Focus API (`/api/focus`, Life OS M6): pomodoro sessions and habits. Field names follow the proto. */
const BASE = "/api/focus";
const org = (orgId: string) => `${BASE}/orgs/${encodeURIComponent(orgId)}`;
const enc = encodeURIComponent;

export type SessionKind = "focus" | "short_break" | "long_break";
export type SessionStatus = "running" | "paused" | "done" | "cancelled";

export interface FocusSession {
  id: string;
  org_id: string;
  user_id: string;
  kind: SessionKind;
  planned_minutes: number;
  started_at: number;
  paused_at: number;
  paused_seconds: number;
  ended_at: number;
  status: SessionStatus;
  task_id: string;
  label: string;
  note: string;
  elapsed_seconds: number;
  remaining_seconds: number;
  server_now: number;
  /** Focus City (M6b). */
  group_key?: string;
  strict?: boolean;
  end_reason?: string;
  building?: Building | null;
  /** Pauses still allowed (-1 = no limit; the city allows one per focus session). */
  pauses_left?: number;
  /** While paused under the limit: when the timer resumes by itself (server seconds); else 0. */
  pause_resumes_at?: number;
}

/** A session as read by this browser: `fetched_at` (client ms) lets the countdown run locally. */
export type LiveSession = FocusSession & { fetched_at: number };

export interface StartSessionInput {
  kind: SessionKind;
  planned_minutes: number;
  task_id?: string;
  label?: string;
  /** Focus City: building group ("" = the person's default). */
  group_key?: string;
  /** 0 = the person's setting, 1 = on, 2 = off. */
  strict?: 0 | 1 | 2;
}

// ---------------------------------------------------------------------------
// Focus City (Life OS M6b)
// ---------------------------------------------------------------------------

export interface Building {
  id: string;
  org_id: string;
  user_id: string;
  session_id: string;
  template_key: string;
  group_key: string;
  /** 0 = ruin. */
  tier: number;
  seed: number;
  x: number;
  y: number;
  width: number;
  depth: number;
  minutes: number;
  built_at: number;
  date: string;
  label: string;
  task_id: string;
}

export interface CatalogTemplate {
  key: string;
  group_key: string;
  tier: number;
  min_minutes: number;
  width: number;
  depth: number;
  unlock_minutes: number;
  unlocked: boolean;
}

export interface CityCatalog {
  version: number;
  total_minutes: number;
  block: number;
  min_minutes: number;
  groups: string[];
  templates: CatalogTemplate[];
}

export interface City {
  buildings: Building[];
  minutes: number;
  count: number;
  ruins: number;
}

export interface FocusPrefs {
  strict_mode: boolean;
  default_group: string;
  city_enabled: boolean;
}

export interface DayStat {
  date: string;
  focus_minutes: number;
  sessions: number;
}

export interface TaskStat {
  task_id: string;
  label: string;
  focus_minutes: number;
}

export interface FocusStats {
  total_minutes: number;
  sessions: number;
  days: DayStat[];
  top: TaskStat[];
  streak_days: number;
}

export type HabitKind = "check" | "count" | "duration";
export type HabitPeriod = "day" | "week";

export interface Habit {
  id: string;
  org_id: string;
  name: string;
  kind: HabitKind;
  period: HabitPeriod;
  target: number;
  unit: string;
  color: string;
  icon: string;
  rest_weekdays: number[];
  archived: boolean;
  created_by: string;
  created_at: number;
  updated_at: number;
  today_value: number;
  period_value: number;
  period_done: boolean;
  streak: number;
  best_streak: number;
  last7: number[];
}

export interface HabitInput {
  name: string;
  kind: HabitKind;
  period: HabitPeriod;
  target: number;
  unit: string;
  color: string;
  icon: string;
  rest_weekdays: number[];
  archived: boolean;
}

export interface Checkin {
  date: string;
  value: number;
  note: string;
}

const live = (s: FocusSession): LiveSession => ({ ...s, fetched_at: Date.now() });

export const focusService = {
  async current(): Promise<LiveSession | null> {
    const res = await apiClient.get<{ session?: FocusSession | null }>(`${BASE}/sessions/current`);
    return res.session ? live(res.session) : null;
  },
  start: (orgId: string, input: StartSessionInput) =>
    apiClient.post<FocusSession>(`${org(orgId)}/sessions`, input).then(live),
  pause: (id: string) => apiClient.post<FocusSession>(`${BASE}/sessions/${enc(id)}/pause`, {}).then(live),
  resume: (id: string) => apiClient.post<FocusSession>(`${BASE}/sessions/${enc(id)}/resume`, {}).then(live),
  finish: (id: string, note = "") =>
    apiClient.post<FocusSession>(`${BASE}/sessions/${enc(id)}/finish`, { note }).then(live),
  cancel: (id: string) => apiClient.post<FocusSession>(`${BASE}/sessions/${enc(id)}/cancel`, {}).then(live),
  /** The latest focus session that ended while you weren't watching (null when none). */
  async unseen(): Promise<FocusSession | null> {
    const res = await apiClient.get<{ session?: FocusSession | null }>(`${BASE}/sessions/unseen`);
    return res.session ?? null;
  },
  markSeen: (id: string) => apiClient.post<unknown>(`${BASE}/sessions/${enc(id)}/seen`, {}),
  /** Strict mode: the tab was left too long. */
  abandon: (id: string) => apiClient.post<FocusSession>(`${BASE}/sessions/${enc(id)}/abandon`, {}).then(live),
  async catalog(orgId: string): Promise<CityCatalog> {
    const res = await apiClient.get<Partial<CityCatalog>>(`${org(orgId)}/city/catalog`);
    return {
      version: res.version ?? 0,
      total_minutes: res.total_minutes ?? 0,
      block: res.block ?? 3,
      min_minutes: res.min_minutes ?? 10,
      groups: res.groups ?? [],
      templates: res.templates ?? [],
    };
  },
  async city(orgId: string, q: { userId?: string; from?: string; to?: string } = {}): Promise<City> {
    const qs = new URLSearchParams();
    if (q.userId) qs.set("user_id", q.userId);
    if (q.from && q.to) {
      qs.set("from", q.from);
      qs.set("to", q.to);
    }
    const res = await apiClient.get<Partial<City>>(`${org(orgId)}/city?${qs}`);
    return { buildings: res.buildings ?? [], minutes: res.minutes ?? 0, count: res.count ?? 0, ruins: res.ruins ?? 0 };
  },
  moveBuilding: (id: string, x: number, y: number) =>
    apiClient.put<Building>(`${BASE}/buildings/${enc(id)}/plot`, { x, y }),
  clearRuin: (id: string) =>
    apiClient.request<{ cleared: boolean }>(`${BASE}/buildings/${enc(id)}`, { method: "DELETE" }),
  async prefs(): Promise<FocusPrefs> {
    const res = await apiClient.get<Partial<FocusPrefs>>(`${BASE}/prefs`);
    return { strict_mode: res.strict_mode ?? false, default_group: res.default_group || "home", city_enabled: res.city_enabled ?? false };
  },
  updatePrefs: (p: Pick<FocusPrefs, "strict_mode" | "default_group">) =>
    apiClient.put<FocusPrefs>(`${BASE}/prefs`, p),
  async list(orgId: string, from: string, to: string): Promise<FocusSession[]> {
    const res = await apiClient.get<{ sessions?: FocusSession[] }>(`${org(orgId)}/sessions?from=${from}&to=${to}`);
    return res.sessions ?? [];
  },
  async stats(orgId: string, from: string, to: string): Promise<FocusStats> {
    const res = await apiClient.get<Partial<FocusStats>>(`${org(orgId)}/stats?from=${from}&to=${to}`);
    return {
      total_minutes: res.total_minutes ?? 0,
      sessions: res.sessions ?? 0,
      days: res.days ?? [],
      top: res.top ?? [],
      streak_days: res.streak_days ?? 0,
    };
  },
};

export const habitService = {
  async list(orgId: string, includeArchived = false): Promise<Habit[]> {
    const res = await apiClient.get<{ habits?: Habit[] }>(
      `${org(orgId)}/habits${includeArchived ? "?include_archived=true" : ""}`,
    );
    return (res.habits ?? []).map(normalizeHabit);
  },
  create: (orgId: string, input: HabitInput) => apiClient.post<Habit>(`${org(orgId)}/habits`, input).then(normalizeHabit),
  update: (id: string, input: HabitInput) =>
    apiClient.put<Habit>(`${BASE}/habits/${enc(id)}`, input).then(normalizeHabit),
  remove: (id: string) => apiClient.request<{ deleted: boolean }>(`${BASE}/habits/${enc(id)}`, { method: "DELETE" }),
  checkin: (id: string, date: string, value: number, note = "") =>
    apiClient.put<Habit>(`${BASE}/habits/${enc(id)}/checkins/${date}`, { value, note }).then(normalizeHabit),
  async history(id: string, from: string, to: string): Promise<{ habit: Habit | null; checkins: Checkin[] }> {
    const res = await apiClient.get<{ habit?: Habit; checkins?: Checkin[] }>(
      `${BASE}/habits/${enc(id)}/history?from=${from}&to=${to}`,
    );
    return { habit: res.habit ? normalizeHabit(res.habit) : null, checkins: res.checkins ?? [] };
  },
};

/** Proto3 JSON leaves zero values out: fill them so the UI can rely on every field. */
export function normalizeHabit(h: Partial<Habit>): Habit {
  return {
    id: h.id ?? "",
    org_id: h.org_id ?? "",
    name: h.name ?? "",
    kind: h.kind ?? "check",
    period: h.period ?? "day",
    target: h.target ?? 1,
    unit: h.unit ?? "",
    color: h.color ?? "",
    icon: h.icon ?? "",
    rest_weekdays: h.rest_weekdays ?? [],
    archived: h.archived ?? false,
    created_by: h.created_by ?? "",
    created_at: h.created_at ?? 0,
    updated_at: h.updated_at ?? 0,
    today_value: h.today_value ?? 0,
    period_value: h.period_value ?? 0,
    period_done: h.period_done ?? false,
    streak: h.streak ?? 0,
    best_streak: h.best_streak ?? 0,
    last7: h.last7 ?? [0, 0, 0, 0, 0, 0, 0],
  };
}
