"use client";

import { Bell, Check, ChevronDown, ChevronUp, ListChecks, MoreHorizontal, Pencil, Repeat, RotateCcw, Timer, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatDmy } from "@/lib/date/calendar";
import { dueInfo, PRIORITY_CLASS } from "@/lib/planner/tasks";
import { cn } from "@/lib/utils";
import type { Project, Task } from "@/services/planner-service";

export function DueChip({ due, time, today }: { due: string; time?: string; today: string }) {
  const t = useTranslations("planner.tasks.due");
  const info = dueInfo(due, today);
  if (!info) return null;
  const label =
    info.days === 0
      ? t("today")
      : info.days === 1
        ? t("tomorrow")
        : info.days === -1
          ? t("yesterday")
          : info.days < 0
            ? t("overdue", { days: -info.days })
            : info.days <= 7
              ? t("inDays", { days: info.days })
              : formatDmy(due);
  return (
    <span
      className={cn(
        "text-xs",
        info.tone === "overdue" && "font-medium text-destructive",
        info.tone === "today" && "font-medium text-primary",
        info.tone !== "overdue" && info.tone !== "today" && "text-muted-foreground",
      )}
      title={formatDmy(due)}
    >
      {label}
      {time ? ` · ${time}` : ""}
    </span>
  );
}

/** One task in a list: tick box, title, due, project, subtasks, actions. */
export function TaskRow({
  task,
  today,
  project,
  highlighted,
  onToggle,
  onOpen,
  onDelete,
  onMove,
  onFocus,
  menu = true,
}: {
  task: Task;
  today: string;
  project?: Project;
  highlighted?: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onDelete: () => void;
  /** Present in lists with a manual order (Inbox, a project). */
  onMove?: (step: -1 | 1) => void;
  /** Start a pomodoro on this task (when the Focus module is on). */
  onFocus?: () => void;
  /** Hide the actions menu (subtasks inside the task dialog). */
  menu?: boolean;
}) {
  const t = useTranslations("planner.tasks");
  const done = task.status === "done";
  return (
    <div
      id={`task-${task.id}`}
      className={cn(
        "group flex items-start gap-3 rounded-xl border border-border bg-card px-3 py-2.5",
        highlighted && "ring-2 ring-primary",
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={task.title}
        onClick={onToggle}
        className={cn(
          "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition",
          PRIORITY_CLASS[task.priority] ?? PRIORITY_CLASS[0],
          done ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
        )}
      >
        {done ? <Check className="h-3 w-3" /> : null}
      </button>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <p className={cn("text-sm text-foreground", done && "text-muted-foreground line-through")}>{task.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {task.due_date ? <DueChip due={task.due_date} time={task.due_time} today={today} /> : null}
          {project ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <span className="h-2 w-2 rounded-full" style={{ background: project.color || "hsl(var(--module-planner))" }} />
              {project.name}
            </span>
          ) : null}
          {task.subtask_count ? (
            <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground">
              <ListChecks className="h-3 w-3" />
              {t("subtasks", { done: task.subtask_done, count: task.subtask_count })}
            </span>
          ) : null}
          {task.repeat ? <Repeat className="h-3 w-3 text-muted-foreground" aria-label={t("repeats")} /> : null}
          {task.remind_days_before.length ? <Bell className="h-3 w-3 text-muted-foreground" aria-label={t("reminders")} /> : null}
        </p>
      </button>
      {menu ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={t("menu.edit")}>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onOpen}>
            <Pencil className="mr-2 h-4 w-4" />
            {t("menu.edit")}
          </DropdownMenuItem>
          {onFocus && !done ? (
            <DropdownMenuItem onClick={onFocus}>
              <Timer className="mr-2 h-4 w-4" />
              {t("menu.focus")}
            </DropdownMenuItem>
          ) : null}
          {done ? (
            <DropdownMenuItem onClick={onToggle}>
              <RotateCcw className="mr-2 h-4 w-4" />
              {t("menu.reopen")}
            </DropdownMenuItem>
          ) : null}
          {onMove ? (
            <>
              <DropdownMenuItem onClick={() => onMove(-1)}>
                <ChevronUp className="mr-2 h-4 w-4" />
                {t("menu.moveUp")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onMove(1)}>
                <ChevronDown className="mr-2 h-4 w-4" />
                {t("menu.moveDown")}
              </DropdownMenuItem>
            </>
          ) : null}
          <DropdownMenuItem onClick={onDelete} className="text-destructive">
            <Trash2 className="mr-2 h-4 w-4" />
            {t("menu.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      ) : null}
    </div>
  );
}
