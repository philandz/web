"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { todayYmd } from "@/lib/date/calendar";
import { checklistTasks, hasChecklist, prepDueDate, splitSteps } from "@/lib/planner/checklists";
import { useCreateChecklistMutation } from "@/modules/planner/hooks";
import type { ImportantDate } from "@/services/planner-service";

type Step = { title: string; on: boolean };

/** Preparation checklist for an important date: template steps per kind, editable (M3.3). */
export function ChecklistDialog({ orgId, date, onClose }: { orgId: string; date: ImportantDate | null; onClose: () => void }) {
  const t = useTranslations("planner.checklist");
  const toast = useToast();
  const create = useCreateChecklistMutation(orgId);
  const [steps, setSteps] = useState<Step[]>([]);
  const [extra, setExtra] = useState("");
  const [due, setDue] = useState("");

  useEffect(() => {
    if (!date) return;
    const template = hasChecklist(date.kind) ? splitSteps(t(`steps.${date.kind}`)) : [];
    setSteps(template.map((title) => ({ title, on: true })));
    setExtra("");
    setDue(prepDueDate(date.next?.date, todayYmd()));
  }, [date, t]);

  const addExtra = () => {
    const title = extra.trim();
    if (!title) return;
    setSteps((s) => [...s, { title, on: true }]);
    setExtra("");
  };

  const chosen = steps.filter((s) => s.on).map((s) => s.title);

  const submit = () => {
    if (!date) return;
    const { parent, steps: subtasks } = checklistTasks(t("title", { title: date.title }), chosen, date.id, due);
    create.mutate(
      { parent, steps: subtasks },
      {
        onSuccess: () => {
          toast.success(t("created"));
          onClose();
        },
        onError: () => toast.error(t("error")),
      },
    );
  };

  return (
    <Dialog open={Boolean(date)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{date ? t("title", { title: date.title }) : ""}</DialogTitle>
          <DialogDescription>{t("hint")}</DialogDescription>
        </DialogHeader>
        <ul className="space-y-1.5">
          {steps.map((s, i) => (
            <li key={`${i}-${s.title}`}>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={s.on}
                  onChange={(e) => setSteps((all) => all.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))}
                />
                <span className={s.on ? "" : "text-muted-foreground line-through"}>{s.title}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <Input
            value={extra}
            placeholder={t("stepPlaceholder")}
            aria-label={t("addStep")}
            onChange={(e) => setExtra(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addExtra();
              }
            }}
          />
          <Button type="button" variant="outline" size="sm" onClick={addExtra} aria-label={t("addStep")}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <div className="space-y-1">
          <Label htmlFor="checklist-due">{t("due")}</Label>
          <DatePicker id="checklist-due" value={due} onChange={setDue} min="2000-01-01" max="2199-12-31" lunar />
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="button" onClick={submit} disabled={!chosen.length || create.isPending}>
            {create.isPending ? t("creating") : t("create", { count: chosen.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
