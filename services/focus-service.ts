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
}

/** A session as read by this browser: `fetched_at` (client ms) lets the countdown run locally. */
export type LiveSession = FocusSession & { fetched_at: number };

export interface StartSessionInput {
  kind: SessionKind;
  planned_minutes: number;
  task_id?: string;
  label?: string;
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
