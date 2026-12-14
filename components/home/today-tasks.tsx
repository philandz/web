"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, ListTodo } from "lucide-react";

import { QuickAddTask } from "@/components/planner/quick-add-task";
import { TaskDialog } from "@/components/planner/task-dialog";
import { TaskRow } from "@/components/planner/task-row";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { todayYmd } from "@/lib/date/calendar";
import { useCompleteTaskMutation, useTasksQuery } from "@/modules/planner/hooks";
import type { Task } from "@/services/planner-service";

/** Home: tasks due today or overdue, ticked in place (Life OS M3.5). */
export function TodayTasks({ orgId }: { orgId: string }) {
  const t = useTranslations("dashboard.home");
  const tTasks = useTranslations("planner.tasks");
  const router = useRouter();
  const toast = useToast();
  const today = todayYmd();
  const { data: tasks = [], isLoading } = useTasksQuery(orgId, { view: "today" });
  const complete = useCompleteTaskMutation();
  const [editing, setEditing] = useState<Task | null>(null);

  return (
    <section className="surface-panel rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <ListTodo className="h-4 w-4" />
          {t("todayTasks")}
        </h2>
        <Button size="sm" variant="ghost" onClick={() => router.push(routes.tasks)}>
          {t("allTasks")}
          <ArrowRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
      <QuickAddTask orgId={orgId} defaults={{ dueDate: today }} />
      <div className="mt-3 space-y-1.5">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        ) : tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("todayTasksEmpty")}</p>
        ) : (
          tasks.slice(0, 8).map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              today={today}
              onToggle={() =>
                complete.mutate(
                  { id: task.id, done: task.status !== "done" },
                  { onError: () => toast.error(tTasks("completeError")) },
                )
              }
              onOpen={() => setEditing(task)}
              onDelete={() => setEditing(task)}
              menu={false}
            />
          ))
        )}
      </div>
      <TaskDialog open={Boolean(editing)} orgId={orgId} task={editing} onClose={() => setEditing(null)} />
    </section>
  );
}
