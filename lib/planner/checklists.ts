import { addDays } from "@/lib/date/calendar";
import type { DateKind, TaskInput } from "@/services/planner-service";

/**
 * Preparation checklists for important dates (master plan M3.3). The steps themselves are copy,
 * in `planner.checklist.steps.<kind>` of each locale, one step per line; this file only says which
 * kinds have one.
 */
export const CHECKLIST_KINDS: DateKind[] = [
  "death_anniversary",
  "birthday",
  "anniversary",
  "holiday",
  "document_expiry",
  "contract",
  "warranty",
  "payment",
  "maturity",
  "domain",
];

export function hasChecklist(kind: string): kind is DateKind {
  return (CHECKLIST_KINDS as string[]).includes(kind);
}

/** One step per line of the locale string. */
export function splitSteps(text: string): string[] {
  return text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Three days before the next occurrence, never in the past; no date → no due date. */
export function prepDueDate(next: string | undefined, today: string): string {
  if (!next) return "";
  const d = addDays(next, -3);
  return d < today ? today : d;
}

/**
 * The tasks a checklist becomes: one parent task linked to the date, and one subtask per step
 * (the subtasks are created with `parent_id` once the parent exists).
 */
export function checklistTasks(
  parentTitle: string,
  steps: string[],
  dateId: string,
  due: string,
): { parent: TaskInput; steps: TaskInput[] } {
  const clean = steps.map((s) => s.trim()).filter(Boolean);
  return {
    parent: {
      title: parentTitle,
      date_id: dateId,
      due_date: due || undefined,
      remind_days_before: due ? [0] : [],
    },
    steps: clean.map((title) => ({ title, due_date: due || undefined })),
  };
}
