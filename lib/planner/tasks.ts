import { addDays } from "@/lib/date/calendar";
import type { Task, TaskInput } from "@/services/planner-service";

export const REPEAT_PRESETS = ["", "FREQ=DAILY", "FREQ=WEEKLY", "FREQ=MONTHLY", "FREQ=YEARLY"] as const;
export type RepeatPreset = (typeof REPEAT_PRESETS)[number];
export const TASK_REMINDER_CHOICES = [7, 1, 0] as const;

/** "FREQ=WEEKLY;INTERVAL=1" → "FREQ=WEEKLY"; anything else as it is. */
export function repeatPreset(rule: string): string {
  const m = /^FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(;INTERVAL=1)?$/.exec(rule.trim().toUpperCase());
  return m ? `FREQ=${m[1]}` : rule;
}

export function repeatInterval(rule: string): number {
  const m = /INTERVAL=(\d+)/i.exec(rule);
  return m ? Number(m[1]) : 1;
}

export function buildRepeat(freq: string, interval: number): string {
  if (!freq) return "";
  return interval > 1 ? `${freq};INTERVAL=${interval}` : freq;
}

export interface TaskFormState {
  title: string;
  note: string;
  projectId: string;
  parentId: string;
  priority: number;
  dueDate: string;
  dueTime: string;
  repeatFreq: string;
  repeatInterval: number;
  estimateMinutes: string;
  dateId: string;
  reminders: number[];
}

export function emptyTaskForm(over: Partial<TaskFormState> = {}): TaskFormState {
  return {
    title: "",
    note: "",
    projectId: "",
    parentId: "",
    priority: 0,
    dueDate: "",
    dueTime: "",
    repeatFreq: "",
    repeatInterval: 1,
    estimateMinutes: "",
    dateId: "",
    reminders: [],
    ...over,
  };
}

export function taskForm(t: Task): TaskFormState {
  const freq = repeatPreset(t.repeat).split(";")[0];
  return {
    title: t.title,
    note: t.note,
    projectId: t.project_id,
    parentId: t.parent_id,
    priority: t.priority,
    dueDate: t.due_date,
    dueTime: t.due_time,
    repeatFreq: t.repeat ? freq : "",
    repeatInterval: repeatInterval(t.repeat),
    estimateMinutes: t.estimate_minutes ? String(t.estimate_minutes) : "",
    dateId: t.date_id,
    reminders: [...t.remind_days_before],
  };
}

export type TaskFormError = "title" | "needsDue" | "estimate";

/** API input or the first problem; mirrors the service's checks. */
export function toTaskInput(f: TaskFormState): { input: TaskInput } | { error: TaskFormError } {
  if (!f.title.trim()) return { error: "title" };
  if (!f.dueDate && (f.dueTime || f.repeatFreq || f.reminders.length)) return { error: "needsDue" };
  const estimate = f.estimateMinutes.trim() ? Number(f.estimateMinutes) : 0;
  if (!Number.isInteger(estimate) || estimate < 0 || estimate > 10_000) return { error: "estimate" };
  return {
    input: {
      title: f.title.trim(),
      note: f.note.trim(),
      project_id: f.projectId,
      parent_id: f.parentId,
      priority: f.priority,
      due_date: f.dueDate,
      due_time: f.dueDate ? f.dueTime : "",
      repeat: f.parentId ? "" : buildRepeat(f.repeatFreq, Math.max(1, Math.min(999, f.repeatInterval || 1))),
      estimate_minutes: estimate,
      date_id: f.dateId,
      remind_days_before: [...f.reminders].sort((a, b) => b - a),
    },
  };
}

/** The input to save an existing task unchanged except for `patch` (e.g. moving its due date). */
export function inputOf(t: Task, patch: Partial<TaskInput> = {}): TaskInput {
  return {
    title: t.title,
    note: t.note,
    project_id: t.project_id,
    parent_id: t.parent_id,
    priority: t.priority,
    due_date: t.due_date,
    due_time: t.due_time,
    repeat: t.repeat,
    estimate_minutes: t.estimate_minutes,
    date_id: t.date_id,
    budget_id: t.budget_id,
    assignee_user_id: t.assignee_user_id,
    remind_days_before: t.remind_days_before,
    ...patch,
  };
}

export type DueTone = "overdue" | "today" | "soon" | "later";

/** How to show a due date: days from today and a tone for the colour. */
export function dueInfo(due: string, today: string): { days: number; tone: DueTone } | null {
  if (!due) return null;
  const days = Math.round((Date.parse(`${due}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  const tone: DueTone = days < 0 ? "overdue" : days === 0 ? "today" : days <= 7 ? "soon" : "later";
  return { days, tone };
}

/** Quick due choices for the quick-add bar. */
export function quickDue(choice: "today" | "tomorrow" | "nextWeek", today: string): string {
  return choice === "today" ? today : choice === "tomorrow" ? addDays(today, 1) : addDays(today, 7);
}

/** Upcoming tasks grouped by due date, in order. */
export function groupByDue(tasks: Task[]): [string, Task[]][] {
  const out = new Map<string, Task[]>();
  for (const t of tasks) out.set(t.due_date, [...(out.get(t.due_date) ?? []), t]);
  return [...out.entries()];
}

/** Moves `id` one step up or down in `ids`; returns the new order (unchanged at the ends). */
export function moveInOrder(ids: string[], id: string, step: -1 | 1): string[] {
  const i = ids.indexOf(id);
  const j = i + step;
  if (i < 0 || j < 0 || j >= ids.length) return ids;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export const PRIORITY_CLASS: Record<number, string> = {
  0: "border-border",
  1: "border-sky-500",
  2: "border-amber-500",
  3: "border-red-500",
};
