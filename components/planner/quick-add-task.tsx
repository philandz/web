"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { todayYmd } from "@/lib/date/calendar";
import { quickDue } from "@/lib/planner/tasks";
import { cn } from "@/lib/utils";
import { useSaveTaskMutation } from "@/modules/planner/hooks";

type DueChoice = "" | "today" | "tomorrow" | "nextWeek";

/** One-line task entry: type, pick a due shortcut, Enter (Life OS M3.4). */
export function QuickAddTask({
  orgId,
  defaults = {},
  autoFocus,
}: {
  orgId: string;
  defaults?: { projectId?: string; dueDate?: string; dateId?: string };
  autoFocus?: boolean;
}) {
  const t = useTranslations("planner.tasks");
  const toast = useToast();
  const save = useSaveTaskMutation(orgId);
  const today = todayYmd();
  const initial: DueChoice = defaults.dueDate === today ? "today" : "";
  const [title, setTitle] = useState("");
  const [due, setDue] = useState<DueChoice>(initial);

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const text = title.trim();
    if (!text) return;
    save.mutate(
      {
        input: {
          title: text,
          project_id: defaults.projectId ?? "",
          date_id: defaults.dateId ?? "",
          due_date: due ? quickDue(due, today) : "",
        },
      },
      {
        onSuccess: () => setTitle(""),
        onError: () => toast.error(t("form.saveError")),
      },
    );
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-border bg-card p-2">
      <div className="flex gap-2">
        <Input
          value={title}
          maxLength={300}
          placeholder={t("quickAddPlaceholder")}
          aria-label={t("quickAddPlaceholder")}
          onChange={(e) => setTitle(e.target.value)}
          className="border-0 shadow-none focus-visible:ring-0"
          autoFocus={autoFocus}
        />
        <Button type="submit" size="sm" disabled={!title.trim() || save.isPending}>
          <Plus className="mr-1 h-4 w-4" />
          {t("quickAdd")}
        </Button>
      </div>
      <div className="mt-1 flex flex-wrap gap-1.5 px-1">
        {(["", "today", "tomorrow", "nextWeek"] as const).map((c) => (
          <button
            key={c || "none"}
            type="button"
            aria-pressed={due === c}
            onClick={() => setDue(c)}
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-xs transition",
              due === c ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            {c ? t(`due.${c}`) : t("due.none")}
          </button>
        ))}
      </div>
    </form>
  );
}
