"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { RelatedNotes } from "@/components/notes/related-notes";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectNative } from "@/components/ui/select";
import { todayYmd } from "@/lib/date/calendar";
import {
  emptyTaskForm,
  inputOf,
  REPEAT_PRESETS,
  TASK_REMINDER_CHOICES,
  taskForm,
  toTaskInput,
  type TaskFormError,
  type TaskFormState,
} from "@/lib/planner/tasks";
import { cn } from "@/lib/utils";
import {
  useCompleteTaskMutation,
  useProjectsQuery,
  useSaveTaskMutation,
  useTasksQuery,
} from "@/modules/planner/hooks";
import type { Task } from "@/services/planner-service";

import { TaskRow } from "./task-row";

/** Create or edit a task, with its subtasks (Life OS M3). */
export function TaskDialog({
  open,
  orgId,
  task,
  defaults,
  dateTitle,
  onClose,
}: {
  open: boolean;
  orgId: string;
  /** Edit this task; absent = create. */
  task?: Task | null;
  /** Prefill for a new task (project of the current view, a date being prepared…). */
  defaults?: Partial<TaskFormState>;
  /** Title of the important date the task prepares for, to show in the form. */
  dateTitle?: string;
  onClose: () => void;
}) {
  const t = useTranslations("planner.tasks");
  const tf = useTranslations("planner.tasks.form");
  const toast = useToast();
  const save = useSaveTaskMutation(orgId);
  const complete = useCompleteTaskMutation();
  const { data: projects = [] } = useProjectsQuery(orgId, false, open);
  const { data: subtasks = [] } = useTasksQuery(orgId, { parentId: task?.id }, open && Boolean(task?.id) && !task?.parent_id);

  const [f, setF] = useState<TaskFormState>(() => (task ? taskForm(task) : emptyTaskForm(defaults)));
  const [error, setError] = useState<TaskFormError | null>(null);
  const [newSub, setNewSub] = useState("");
  const today = todayYmd();

  useEffect(() => {
    if (open) {
      setF(task ? taskForm(task) : emptyTaskForm(defaults));
      setError(null);
      setNewSub("");
    }
    // defaults is a fresh object each render; reset only when the dialog opens or the task changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task]);

  const set = (patch: Partial<TaskFormState>) => {
    setF((prev) => ({ ...prev, ...patch }));
    setError(null);
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const built = toTaskInput(f);
    if ("error" in built) {
      setError(built.error);
      return;
    }
    // Keep what the form does not show (person in charge, budget link).
    const input = task ? inputOf(task, built.input) : built.input;
    save.mutate(
      { id: task?.id, input },
      {
        onSuccess: () => {
          toast.success(tf("saved"));
          onClose();
        },
        onError: () => toast.error(tf("saveError")),
      },
    );
  }

  function addSubtask() {
    const title = newSub.trim();
    if (!title || !task) return;
    save.mutate(
      { input: { title, parent_id: task.id, project_id: task.project_id } },
      { onSuccess: () => setNewSub(""), onError: () => toast.error(tf("saveError")) },
    );
  }

  const isSubtask = Boolean(f.parentId);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{task ? tf("editTitle") : tf("createTitle")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 py-1" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="task-title">{tf("title")}</Label>
            <Input
              id="task-title"
              value={f.title}
              maxLength={300}
              onChange={(e) => set({ title: e.target.value })}
              aria-invalid={error === "title"}
              autoFocus
            />
            {dateTitle ? <p className="text-xs text-muted-foreground">{tf("forDate", { title: dateTitle })}</p> : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {!isSubtask ? (
              <div className="space-y-1.5">
                <Label>{tf("project")}</Label>
                <SelectNative value={f.projectId} onValueChange={(v) => set({ projectId: v })} aria-label={tf("project")}>
                  <option value="">{tf("noProject")}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </SelectNative>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label>{tf("priority")}</Label>
              <SegmentedControl
                value={String(f.priority)}
                onChange={(v) => set({ priority: Number(v) })}
                options={["0", "1", "2", "3"].map((p) => ({ value: p, label: t(`priority.${p}`) }))}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
            <div className="space-y-1.5">
              <Label htmlFor="task-due">{tf("dueDate")}</Label>
              <DatePicker id="task-due" value={f.dueDate} onChange={(v) => set({ dueDate: v })} min="2000-01-01" max="2199-12-31" lunar />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-time">{tf("dueTime")}</Label>
              <Input
                id="task-time"
                type="time"
                value={f.dueTime}
                disabled={!f.dueDate}
                onChange={(e) => set({ dueTime: e.target.value })}
              />
            </div>
          </div>

          {!isSubtask ? (
            <div className="space-y-1.5">
              <Label>{tf("repeat")}</Label>
              <div className="flex flex-wrap items-center gap-2">
                <SelectNative
                  className="w-44"
                  value={f.repeatFreq}
                  onValueChange={(v) => set({ repeatFreq: v })}
                  aria-label={tf("repeat")}
                  disabled={!f.dueDate}
                >
                  {REPEAT_PRESETS.map((r) => (
                    <option key={r || "none"} value={r}>
                      {r ? tf(`repeatFreq.${r}`) : tf("repeatNone")}
                    </option>
                  ))}
                </SelectNative>
                {f.repeatFreq ? (
                  <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    {tf("repeatEvery")}
                    <Input
                      type="number"
                      min={1}
                      max={999}
                      className="h-9 w-20"
                      value={f.repeatInterval}
                      onChange={(e) => set({ repeatInterval: Number(e.target.value) || 1 })}
                    />
                  </label>
                ) : null}
              </div>
              {f.repeatFreq ? <p className="text-xs text-muted-foreground">{tf("repeatHint")}</p> : null}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label>{tf("reminders")}</Label>
            <div className="flex flex-wrap gap-2">
              {TASK_REMINDER_CHOICES.map((days) => {
                const on = f.reminders.includes(days);
                return (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={on}
                    disabled={!f.dueDate}
                    onClick={() => set({ reminders: on ? f.reminders.filter((x) => x !== days) : [...f.reminders, days] })}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition disabled:opacity-50",
                      on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {days === 0 ? tf("reminderSameDay") : tf("reminderDays", { days })}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
            <div className="space-y-1.5">
              <Label htmlFor="task-estimate">{tf("estimate")}</Label>
              <Input
                id="task-estimate"
                inputMode="numeric"
                value={f.estimateMinutes}
                onChange={(e) => set({ estimateMinutes: e.target.value.replace(/\D/g, "") })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-note">{tf("note")}</Label>
              <textarea
                id="task-note"
                rows={2}
                maxLength={5000}
                value={f.note}
                onChange={(e) => set({ note: e.target.value })}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
          </div>

          {!isSubtask ? (
            <div className="space-y-2">
              <Label>{tf("subtasks")}</Label>
              {task ? (
                <>
                  <div className="space-y-1.5">
                    {subtasks.map((s) => (
                      <TaskRow
                        key={s.id}
                        task={s}
                        today={today}
                        onToggle={() => complete.mutate({ id: s.id, done: s.status !== "done" })}
                        onOpen={() => undefined}
                        onDelete={() => undefined}
                        menu={false}
                      />
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={newSub}
                      placeholder={tf("addSubtask")}
                      maxLength={300}
                      onChange={(e) => setNewSub(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSubtask();
                        }
                      }}
                    />
                    <Button type="button" variant="outline" size="sm" onClick={addSubtask} aria-label={tf("addSubtask")}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">{tf("subtasksAfterSave")}</p>
              )}
            </div>
          ) : null}

          {task?.id ? <RelatedNotes orgId={orgId} kind="task" refId={task.id} title={task.title} /> : null}

          {error ? <p className="text-sm text-destructive">{tf(`errors.${error}`)}</p> : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {tf("cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {tf("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
