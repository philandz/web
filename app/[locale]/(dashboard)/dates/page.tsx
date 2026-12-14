"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Bell, CalendarHeart, ListChecks, ListPlus, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { ChecklistDialog } from "@/components/planner/checklist-dialog";
import { DateFormDialog } from "@/components/planner/date-form-dialog";
import { TaskDialog } from "@/components/planner/task-dialog";
import { EmptyState } from "@/components/state/empty-state";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { addDays, formatDmy, todayYmd } from "@/lib/date/calendar";
import { formatLunar } from "@/lib/lunar";
import { hasChecklist } from "@/lib/planner/checklists";
import { bucketOf, KIND_ICON, monthKey, type Bucket } from "@/lib/planner/dates";
import { cn } from "@/lib/utils";
import { useDatesQuery, useDeleteDateMutation } from "@/modules/planner/hooks";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";
import { useOrgModulesQuery } from "@/modules/workspace/hooks";
import { DATE_KINDS, type DateKind, type ImportantDate } from "@/services/planner-service";

/** Important dates of the selected org (Life OS M2.6). */
export default function DatesPage() {
  const t = useTranslations("planner.dates");
  const tShell = useTranslations("dashboard.shell");
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const searchParams = useSearchParams();
  const tenant = useTenantContext();
  const orgId = tenant.selectedOrgId;

  const { data: modules, isLoading: loadingModules } = useOrgModulesQuery(orgId);
  const plannerOn = Boolean(modules?.find((m) => m.key === "planner")?.enabled);
  const { data: dates = [], isLoading, isError } = useDatesQuery(orgId, plannerOn);
  const remove = useDeleteDateMutation();

  const [kind, setKind] = useState<DateKind | "">("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<ImportantDate | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ImportantDate | null>(null);
  const [preparing, setPreparing] = useState<ImportantDate | null>(null);
  const [checklist, setChecklist] = useState<ImportantDate | null>(null);
  const tTasks = useTranslations("planner.tasks");
  const focus = searchParams.get("focus");

  useEffect(() => {
    if (!focus || !dates.length) return;
    document.getElementById(`date-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus, dates.length]);

  const shown = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase();
    return dates.filter((d) => (!kind || d.kind === kind) && (!needle || d.title.toLocaleLowerCase().includes(needle)));
  }, [dates, kind, q]);

  const groups = useMemo(() => {
    const by: Record<Bucket, ImportantDate[]> = { soon: [], later: [], past: [] };
    for (const d of shown) by[bucketOf(d)].push(d);
    // "Later" grouped by month of the next occurrence.
    const months = new Map<string, ImportantDate[]>();
    for (const d of by.later) {
      const key = monthKey(d);
      months.set(key, [...(months.get(key) ?? []), d]);
    }
    return { soon: by.soon, months: [...months.entries()], past: by.past };
  }, [shown]);

  const kindsPresent = useMemo(() => DATE_KINDS.filter((k) => dates.some((d) => d.kind === k)), [dates]);
  const monthTitle = (key: string) =>
    new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { month: "long", year: "numeric" }).format(
      new Date(`${key}-01T00:00:00`),
    );

  if (!orgId) return <EmptyState title={tShell("noOrganization")} description={t("subtitle")} />;

  if (!loadingModules && !plannerOn) {
    return (
      <div className="space-y-5 animate-fade-in-up">
        <PageHeader title={t("title")} description={t("subtitle")} icon={<CalendarHeart className="h-5 w-5" />} />
        <EmptyState
          title={t("moduleOffTitle")}
          description={t("moduleOffBody")}
          action={<Button onClick={() => router.push(routes.settingsModules)}>{t("moduleOffAction")}</Button>}
        />
      </div>
    );
  }

  const card = (d: ImportantDate) => (
    <DateCard
      key={d.id}
      date={d}
      highlighted={d.id === focus}
      onEdit={() => setEditing(d)}
      onDelete={() => setDeleting(d)}
      onPrepare={() => setPreparing(d)}
      onChecklist={() => setChecklist(d)}
    />
  );

  return (
    <div className="space-y-5 animate-fade-in-up">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        icon={<CalendarHeart className="h-5 w-5" />}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="mr-1 h-4 w-4" />
            {t("add")}
          </Button>
        }
      />

      {dates.length > 0 ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className="pl-9" aria-label={t("search")} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["", ...kindsPresent] as const).map((k) => (
              <button
                key={k || "all"}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition",
                  kind === k ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
                )}
              >
                {k ? t(`kinds.${k}`) : t("all")}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {isLoading || loadingModules ? (
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      ) : isError ? (
        <p className="text-sm text-destructive">{t("loadError")}</p>
      ) : dates.length === 0 ? (
        <EmptyState
          title={t("emptyTitle")}
          description={t("emptyBody")}
          action={<Button onClick={() => setCreating(true)}>{t("add")}</Button>}
        />
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noMatch")}</p>
      ) : (
        <div className="space-y-6">
          {groups.soon.length ? (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-foreground">{t("sections.soon")}</h2>
              <div className="space-y-2">{groups.soon.map(card)}</div>
            </section>
          ) : null}
          {groups.months.map(([key, list]) => (
            <section key={key} className="space-y-2">
              <h2 className="text-sm font-semibold capitalize text-foreground">{monthTitle(key)}</h2>
              <div className="space-y-2">{list.map(card)}</div>
            </section>
          ))}
          {groups.past.length ? (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-muted-foreground">{t("sections.past")}</h2>
              <div className="space-y-2 opacity-70">{groups.past.map(card)}</div>
            </section>
          ) : null}
        </div>
      )}

      <DateFormDialog
        open={creating || Boolean(editing)}
        orgId={orgId}
        date={editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      />
      <TaskDialog
        open={Boolean(preparing)}
        orgId={orgId}
        dateTitle={preparing?.title}
        defaults={
          preparing
            ? {
                title: tTasks("prepTitle", { title: preparing.title }),
                dateId: preparing.id,
                // Three days ahead of the next occurrence, never in the past.
                dueDate: preparing.next
                  ? [addDays(preparing.next.date, -3), todayYmd()].sort().reverse()[0]
                  : "",
                reminders: preparing.next ? [0] : [],
              }
            : undefined
        }
        onClose={() => setPreparing(null)}
      />
      <ChecklistDialog orgId={orgId} date={checklist} onClose={() => setChecklist(null)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={t("deleteTitle", { title: deleting?.title ?? "" })}
        description={t("deleteBody")}
        destructive
        confirmLabel={t("delete")}
        loading={remove.isPending}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(t("deleted"));
              setDeleting(null);
            },
            onError: () => toast.error(t("deleteError")),
          });
        }}
      />
    </div>
  );
}

function DateCard({
  date: d,
  highlighted,
  onEdit,
  onDelete,
  onPrepare,
  onChecklist,
}: {
  date: ImportantDate;
  highlighted: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onPrepare: () => void;
  onChecklist: () => void;
}) {
  const tTasks = useTranslations("planner.tasks");
  const tChecklist = useTranslations("planner.checklist");
  const t = useTranslations("planner.dates");
  const Icon = KIND_ICON[d.kind] ?? KIND_ICON.other;
  const next = d.next;
  const days = next?.days_until;
  const lunar = next?.lunar ?? (d.calendar === "lunar" ? d.lunar : null);

  const countdown =
    days === undefined || days === null
      ? null
      : days === 0
        ? t("today")
        : days === 1
          ? t("tomorrow")
          : t("inDays", { days });
  const yearsText =
    next && next.years > 0 ? t(d.kind === "birthday" ? "years.birthday" : "years.default", { years: next.years }) : null;
  const shownDate = next?.date ?? (d.calendar === "solar" ? d.solar_date : "");

  return (
    <article
      id={`date-${d.id}`}
      className={cn(
        "surface-panel flex items-center gap-3 rounded-2xl p-3 sm:p-4",
        highlighted && "ring-2 ring-primary",
      )}
    >
      <span
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
        style={{ background: "hsl(var(--module-planner) / 0.15)", color: "hsl(var(--module-planner))" }}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{d.title}</p>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>{t(`kinds.${d.kind}`)}</span>
          {shownDate ? <span>· {formatDmy(shownDate)}</span> : null}
          {lunar ? (
            <span>
              ·{" "}
              {t("lunarLabel", {
                date: formatLunar(
                  { year: lunar.year, month: lunar.month, day: lunar.day, isLeap: lunar.is_leap },
                  { leapLabel: t("leap") },
                ),
              })}
            </span>
          ) : null}
          {next?.in_leap_month ? <span>· {t("leapOccurrence")}</span> : null}
          {d.remind_days_before.length ? (
            <span className="inline-flex items-center gap-0.5" title={t("remindersCount", { count: d.remind_days_before.length })}>
              · <Bell className="h-3 w-3" />
              {d.remind_days_before.length}
            </span>
          ) : null}
        </p>
      </div>
      <div className="text-right">
        {countdown ? (
          <p className={cn("text-sm font-semibold", days !== undefined && days <= 7 ? "text-primary" : "text-foreground")}>{countdown}</p>
        ) : null}
        {yearsText ? <p className="text-xs text-muted-foreground">{yearsText}</p> : null}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" aria-label={t("edit")}>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onEdit}>
            <Pencil className="mr-2 h-4 w-4" />
            {t("edit")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onPrepare}>
            <ListPlus className="mr-2 h-4 w-4" />
            {tTasks("prepTask")}
          </DropdownMenuItem>
          {hasChecklist(d.kind) ? (
            <DropdownMenuItem onClick={onChecklist}>
              <ListChecks className="mr-2 h-4 w-4" />
              {tChecklist("menu")}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onClick={onDelete} className="text-destructive">
            <Trash2 className="mr-2 h-4 w-4" />
            {t("delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </article>
  );
}
