"use client";

import { useLocale, useTranslations } from "next-intl";
import { Check, Pencil, Timer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { addDays, formatDmy } from "@/lib/date/calendar";
import type { Project, Task } from "@/services/planner-service";

interface TaskPeekProps {
  task: Task | null;
  project?: Project;
  today: string;
  onEdit: () => void;
  onToggle: () => void;
  onTomorrow?: () => void;
  onFocus?: () => void;
}

/**
 * The task detail beside the list on wide screens (ADR-0006, canvas "Việc"). Read-only summary
 * with the common actions; full editing stays in TaskDialog.
 */
export function TaskPeek({ task, project, today, onEdit, onToggle, onTomorrow, onFocus }: TaskPeekProps) {
  const t = useTranslations("planner.tasks");
  const locale = useLocale();
  if (!task) {
    return (
      <aside aria-label={t("peek.label")} className="surface-panel ui-card rounded-2xl p-5 text-sm text-muted-foreground">
        {t("peek.empty")}
      </aside>
    );
  }
  const due = task.due_date
    ? task.due_date === today
      ? t("peek.today")
      : capitalize(
          new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { weekday: "long", day: "numeric", month: "numeric" }).format(
            new Date(`${task.due_date}T00:00:00`),
          ),
        )
    : t("peek.noDue");
  const done = task.status === "done";
  return (
    <aside aria-label={t("peek.label")} aria-live="polite" className="surface-panel ui-card space-y-4 rounded-2xl p-5" data-testid="task-peek">
      <div>
        {project ? <p className="text-xs text-muted-foreground">{project.name}</p> : null}
        <h2 className={done ? "text-lg font-semibold text-muted-foreground line-through" : "text-lg font-semibold text-foreground"}>{task.title}</h2>
      </div>
      <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
        <dt className="text-muted-foreground">{t("peek.due")}</dt>
        <dd className="text-foreground">
          {due}
          {task.due_time ? `, ${task.due_time.slice(0, 5)}` : ""}
          {task.due_date && task.due_date < today && !done ? <span className="ml-1 text-bad">({t("peek.overdue")})</span> : null}
        </dd>
        {task.subtask_count > 0 ? (
          <>
            <dt className="text-muted-foreground">{t("peek.steps")}</dt>
            <dd className="font-num text-foreground">{t("peek.stepsDone", { done: task.subtask_done, total: task.subtask_count })}</dd>
          </>
        ) : null}
        {task.estimate_minutes > 0 ? (
          <>
            <dt className="text-muted-foreground">{t("peek.estimate")}</dt>
            <dd className="font-num text-foreground">{t("peek.minutes", { count: task.estimate_minutes })}</dd>
          </>
        ) : null}
        {task.note ? (
          <>
            <dt className="text-muted-foreground">{t("peek.note")}</dt>
            <dd className="whitespace-pre-line text-foreground">{task.note}</dd>
          </>
        ) : null}
        {task.completed_at ? (
          <>
            <dt className="text-muted-foreground">{t("peek.doneAt")}</dt>
            <dd className="text-foreground">{formatDmy(new Date(task.completed_at * 1000).toISOString().slice(0, 10))}</dd>
          </>
        ) : null}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={onToggle} variant={done ? "outline" : "default"}>
          <Check className="mr-1 h-4 w-4" />
          {done ? t("peek.reopen") : t("peek.complete")}
        </Button>
        <Button size="sm" variant="outline" onClick={onEdit}>
          <Pencil className="mr-1 h-4 w-4" />
          {t("peek.edit")}
        </Button>
        {onFocus && !done ? (
          <Button size="sm" variant="outline" onClick={onFocus}>
            <Timer className="mr-1 h-4 w-4" />
            {t("peek.focus")}
          </Button>
        ) : null}
        {onTomorrow && !done && task.due_date !== addDays(today, 1) ? (
          <Button size="sm" variant="ghost" onClick={onTomorrow}>
            {t("peek.tomorrow")}
          </Button>
        ) : null}
      </div>
    </aside>
  );
}

const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
