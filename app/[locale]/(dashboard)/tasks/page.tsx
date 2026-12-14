"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CalendarClock, CheckCheck, FolderPlus, Inbox, ListTodo, MoreHorizontal, Pencil, Sun, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { ProjectDialog } from "@/components/planner/project-dialog";
import { QuickAddTask } from "@/components/planner/quick-add-task";
import { TaskDialog } from "@/components/planner/task-dialog";
import { TaskPeek } from "@/components/planner/task-peek";
import { TaskRow } from "@/components/planner/task-row";
import { EmptyState } from "@/components/state/empty-state";
import { ThemeArt } from "@/components/theme/theme-art";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { addDays, formatDmy, todayYmd } from "@/lib/date/calendar";
import { isFeatureEnabled } from "@/lib/features";
import { groupByDue, inputOf, moveInOrder } from "@/lib/planner/tasks";
import { cn } from "@/lib/utils";
import {
  useCompleteTaskMutation,
  useDeleteProjectMutation,
  useDeleteTaskMutation,
  useProjectsQuery,
  useReorderTasksMutation,
  useSaveTaskMutation,
  useTasksQuery,
} from "@/modules/planner/hooks";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";
import { useOrgModulesQuery } from "@/modules/workspace/hooks";
import type { Project, Task, TaskView } from "@/services/planner-service";

type Selected = { view: Exclude<TaskView, "project" | "all" | "date"> } | { view: "project"; projectId: string };

const VIEWS = [
  { view: "today", icon: Sun },
  { view: "upcoming", icon: CalendarClock },
  { view: "inbox", icon: Inbox },
  { view: "done", icon: CheckCheck },
] as const;

/** Tasks of the selected org (Life OS M3). */
export default function TasksPage() {
  const t = useTranslations("planner.tasks");
  const tShell = useTranslations("dashboard.shell");
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const searchParams = useSearchParams();
  const tenant = useTenantContext();
  const orgId = tenant.selectedOrgId;
  const today = todayYmd();

  const { data: modules, isLoading: loadingModules } = useOrgModulesQuery(orgId);
  const plannerOn = Boolean(modules?.find((m) => m.key === "planner")?.enabled);
  const focusOn = Boolean(modules?.find((m) => m.key === "focus")?.enabled);

  const [selected, setSelected] = useState<Selected>({ view: "today" });
  const query =
    selected.view === "project" ? { view: "project" as const, projectId: selected.projectId } : { view: selected.view };
  const { data: tasks = [], isLoading, isError } = useTasksQuery(orgId, query, plannerOn);
  const { data: projects = [] } = useProjectsQuery(orgId, false, plannerOn);
  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const complete = useCompleteTaskMutation();
  const remove = useDeleteTaskMutation();
  const reorder = useReorderTasksMutation(orgId ?? "");
  const removeProject = useDeleteProjectMutation();

  const [editing, setEditing] = useState<Task | null>(null);
  // ADR-0006 (canvas "Việc"): on wide screens a task opens in the panel beside the list.
  const refreshed = isFeatureEnabled("uiRefresh");
  const [peekId, setPeekId] = useState<string | null>(null);
  const saveTask = useSaveTaskMutation(orgId ?? "");
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [projectDialog, setProjectDialog] = useState<{ open: boolean; project?: Project | null }>({ open: false });
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);
  const focus = searchParams.get("focus");

  useEffect(() => {
    if (focus && tasks.length) document.getElementById(`task-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus, tasks.length]);

  if (!orgId) return <EmptyState title={tShell("noOrganization")} description={t("subtitle")} />;

  if (!loadingModules && !plannerOn) {
    return (
      <div className="space-y-5 animate-fade-in-up">
        <PageHeader title={t("title")} description={t("subtitle")} icon={<ListTodo className="h-5 w-5" />} />
        <EmptyState
          title={t("moduleOffTitle")}
          description={t("moduleOffBody")}
          action={<Button onClick={() => router.push(routes.settingsModules)}>{t("moduleOffAction")}</Button>}
        />
      </div>
    );
  }

  const manualOrder = selected.view === "inbox" || selected.view === "project";
  const toggle = (task: Task) =>
    complete.mutate(
      { id: task.id, done: task.status !== "done" },
      {
        onSuccess: (res) => {
          if (task.status === "done") return;
          toast.success(
            res.next?.due_date
              ? `${t("completed", { title: task.title })} ${t("nextOpened", { date: formatDmy(res.next.due_date) })}`
              : t("completed", { title: task.title }),
          );
        },
        onError: () => toast.error(t("completeError")),
      },
    );

  const row = (task: Task) => (
    <TaskRow
      key={task.id}
      task={task}
      today={today}
      project={selected.view === "project" ? undefined : projectById.get(task.project_id)}
      highlighted={task.id === focus}
      onToggle={() => toggle(task)}
      onOpen={() => {
        if (refreshed && window.matchMedia("(min-width: 1280px)").matches) setPeekId(task.id);
        else setEditing(task);
      }}
      onDelete={() => setDeleting(task)}
      onMove={manualOrder ? (step) => reorder.mutate(moveInOrder(tasks.map((x) => x.id), task.id, step)) : undefined}
      onFocus={focusOn ? () => router.push(`${routes.pomodoro}?task=${encodeURIComponent(task.id)}`) : undefined}
    />
  );

  const dayTitle = (ymd: string) =>
    new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { weekday: "long", day: "numeric", month: "long" }).format(
      new Date(`${ymd}T00:00:00`),
    );

  const currentProject = selected.view === "project" ? projectById.get(selected.projectId) : undefined;
  const quickDefaults =
    selected.view === "project"
      ? { projectId: selected.projectId }
      : selected.view === "today"
        ? { dueDate: today }
        : {};

  const navButton = (active: boolean, onClick: () => void, children: React.ReactNode, key: string) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm transition",
        active ? "bg-primary/10 font-medium text-primary" : "text-foreground hover:bg-muted",
      )}
    >
      {children}
    </button>
  );

  return (
    <div className="space-y-5 animate-fade-in-up">
      <PageHeader title={t("title")} description={t("subtitle")} icon={<ListTodo className="h-5 w-5" />} />

      <div className={cn("grid gap-5 md:grid-cols-[13rem_minmax(0,1fr)]", refreshed && "xl:grid-cols-[13rem_minmax(0,1fr)_19rem]")}>
        <nav className="space-y-4" aria-label={t("title")}>
          <div className="flex gap-1 overflow-x-auto md:block md:space-y-0.5">
            {VIEWS.map(({ view, icon: Icon }) =>
              navButton(
                selected.view === view,
                () => setSelected({ view }),
                <>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{t(`views.${view}`)}</span>
                </>,
                view,
              ),
            )}
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between px-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("projects")}</p>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                aria-label={t("newProject")}
                onClick={() => setProjectDialog({ open: true, project: null })}
              >
                <FolderPlus className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex gap-1 overflow-x-auto md:block md:space-y-0.5">
              {projects.length === 0 ? <p className="px-3 text-xs text-muted-foreground">{t("noProjects")}</p> : null}
              {projects.map((p) =>
                navButton(
                  selected.view === "project" && selected.projectId === p.id,
                  () => setSelected({ view: "project", projectId: p.id }),
                  <>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color || "hsl(var(--module-planner))" }} />
                    <span className="min-w-0 flex-1 truncate whitespace-nowrap">{p.name}</span>
                    {p.open_count ? <span className="text-xs text-muted-foreground">{p.open_count}</span> : null}
                  </>,
                  p.id,
                ),
              )}
            </div>
          </div>
        </nav>

        <section className="min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              {currentProject ? (
                <>
                  <span className="h-3 w-3 rounded-full" style={{ background: currentProject.color || "hsl(var(--module-planner))" }} />
                  {currentProject.name}
                </>
              ) : selected.view !== "project" ? (
                t(`views.${selected.view}`)
              ) : null}
            </h2>
            {currentProject ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" aria-label={t("project.edit")}>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setProjectDialog({ open: true, project: currentProject })}>
                    <Pencil className="mr-2 h-4 w-4" />
                    {t("project.edit")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setDeletingProject(currentProject)} className="text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />
                    {t("project.delete")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>

          {selected.view !== "done" ? (
            <QuickAddTask key={JSON.stringify(query)} orgId={orgId} defaults={quickDefaults} />
          ) : null}

          {isLoading || loadingModules ? (
            <p className="text-sm text-muted-foreground">{t("loading")}</p>
          ) : isError ? (
            <p className="text-sm text-destructive">{t("loadError")}</p>
          ) : tasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              <ThemeArt scene="empty-tasks" className="mx-auto mb-3 max-w-[160px]" />
              <p>{t(`empty.${selected.view}`)}</p>
            </div>
          ) : selected.view === "upcoming" ? (
            <div className="space-y-4">
              {groupByDue(tasks).map(([day, list]) => (
                <div key={day} className="space-y-1.5">
                  <h3 className="text-xs font-semibold capitalize text-muted-foreground">{dayTitle(day)}</h3>
                  {list.map(row)}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">{tasks.map(row)}</div>
          )}
        </section>
        {refreshed ? (
          <div className="hidden xl:block">
            {(() => {
              const peek = tasks.find((x) => x.id === peekId) ?? null;
              return (
                <TaskPeek
                  task={peek}
                  project={peek ? projectById.get(peek.project_id) : undefined}
                  today={today}
                  onEdit={() => peek && setEditing(peek)}
                  onToggle={() => peek && toggle(peek)}
                  onTomorrow={
                    peek
                      ? () =>
                          saveTask.mutate(
                            { id: peek.id, input: inputOf(peek, { due_date: addDays(today, 1) }) },
                            { onError: () => toast.error(t("completeError")) },
                          )
                      : undefined
                  }
                  onFocus={focusOn && peek ? () => router.push(`${routes.pomodoro}?task=${encodeURIComponent(peek.id)}`) : undefined}
                />
              );
            })()}
          </div>
        ) : null}
      </div>

      <TaskDialog open={Boolean(editing)} orgId={orgId} task={editing} onClose={() => setEditing(null)} />
      <ProjectDialog
        open={projectDialog.open}
        orgId={orgId}
        project={projectDialog.project}
        onClose={() => setProjectDialog({ open: false })}
        onCreated={(p) => setSelected({ view: "project", projectId: p.id })}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={t("deleteTitle", { title: deleting?.title ?? "" })}
        description={t("deleteBody")}
        destructive
        confirmLabel={t("menu.delete")}
        loading={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(t("deleted"));
              setDeleting(null);
            },
            onError: () => toast.error(t("deleteError")),
          })
        }
      />
      <ConfirmDialog
        open={Boolean(deletingProject)}
        onOpenChange={(v) => !v && setDeletingProject(null)}
        title={t("project.deleteTitle", { name: deletingProject?.name ?? "" })}
        description={t("project.deleteBody")}
        destructive
        confirmLabel={t("project.delete")}
        loading={removeProject.isPending}
        onConfirm={() =>
          deletingProject &&
          removeProject.mutate(deletingProject.id, {
            onSuccess: () => {
              toast.success(t("deleted"));
              setDeletingProject(null);
              setSelected({ view: "inbox" });
            },
            onError: () => toast.error(t("deleteError")),
          })
        }
      />
    </div>
  );
}
