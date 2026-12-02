"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Repeat2 } from "lucide-react";

import { HabitCard } from "@/components/focus/habit-card";
import { HabitDialog } from "@/components/focus/habit-dialog";
import { HabitHistoryDialog } from "@/components/focus/habit-history-dialog";
import { ModuleGate } from "@/components/focus/module-gate";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/state/empty-state";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useAuthStore } from "@/lib/auth-store";
import { todayYmd } from "@/lib/date/calendar";
import { isRestDay } from "@/lib/focus/habits";
import { useCheckinMutation, useDeleteHabitMutation, useHabitsQuery } from "@/modules/focus/hooks";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";
import type { Habit } from "@/services/focus-service";

/** Habits of the org (Life OS M6.2): everyone sees them, the creator (and owner/admin) checks them in. */
export default function HabitsPage() {
  return (
    <div className="animate-fade-in-up space-y-5">
      <ModuleGate>{(orgId) => <HabitsBody orgId={orgId} />}</ModuleGate>
    </div>
  );
}

function HabitsBody({ orgId }: { orgId: string }) {
  const t = useTranslations("focus.habits");
  const toast = useToast();
  const today = todayYmd();
  const me = useAuthStore((s) => s.profile?.id ?? "");
  const role = useTenantContext().orgRole;
  const manages = role === "owner" || role === "admin";
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [archived, setArchived] = useState(false);
  const { data: habits = [], isLoading } = useHabitsQuery(orgId, archived);
  const checkin = useCheckinMutation(orgId);
  const remove = useDeleteHabitMutation();
  const [editing, setEditing] = useState<{
    open: boolean;
    habit?: Habit | null;
  }>({ open: false });
  const [viewing, setViewing] = useState<Habit | null>(null);
  const [deleting, setDeleting] = useState<Habit | null>(null);

  const shown = useMemo(() => {
    const list = habits.filter((h) => (scope === "mine" ? h.created_by === me : true) && (archived || !h.archived));
    // What is still to do today first.
    const todo = (h: Habit) => (h.archived ? 2 : h.period_done || (h.period === "day" && isRestDay(h, today)) ? 1 : 0);
    return [...list].sort((a, b) => todo(a) - todo(b));
  }, [habits, scope, me, archived, today]);
  const active = shown.filter((h) => !h.archived && !(h.period === "day" && isRestDay(h, today)));
  const doneCount = active.filter((h) => h.period_done).length;
  const canEdit = (h: Habit) => manages || h.created_by === me;

  return (
    <>
      <PageHeader
        icon={<Repeat2 className="h-5 w-5" />}
        title={t("title")}
        description={active.length ? t("summary", { done: doneCount, total: active.length }) : t("subtitle")}
        actions={
          <Button onClick={() => setEditing({ open: true })}>
            <Plus className="mr-1 h-4 w-4" />
            {t("add")}
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl
          className="w-56"
          value={scope}
          onChange={(v) => setScope(v as "mine" | "all")}
          options={[
            { value: "mine", label: t("mine") },
            { value: "all", label: t("all") },
          ]}
        />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
          {t("showArchived")}
        </label>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      ) : shown.length === 0 ? (
        <EmptyState
          title={t("emptyTitle")}
          description={t("emptyBody")}
          action={<Button onClick={() => setEditing({ open: true })}>{t("add")}</Button>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {shown.map((h) => (
            <HabitCard
              key={h.id}
              habit={h}
              today={today}
              canEdit={canEdit(h)}
              onSet={(value) =>
                checkin.mutate(
                  { id: h.id, date: today, value, today: true },
                  { onError: () => toast.error(t("checkinError")) },
                )
              }
              onOpen={() => setViewing(h)}
              onEdit={() => setEditing({ open: true, habit: h })}
              onDelete={() => setDeleting(h)}
            />
          ))}
        </div>
      )}

      <HabitDialog
        open={editing.open}
        orgId={orgId}
        habit={editing.habit}
        onClose={() => setEditing({ open: false })}
      />
      <HabitHistoryDialog
        habit={viewing}
        orgId={orgId}
        today={today}
        canEdit={viewing ? canEdit(viewing) : false}
        onClose={() => setViewing(null)}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={t("deleteTitle")}
        description={t("deleteBody", { name: deleting?.name ?? "" })}
        confirmLabel={t("delete")}
        destructive
        loading={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => setDeleting(null),
            onError: () => toast.error(t("deleteError")),
          })
        }
      />
    </>
  );
}
