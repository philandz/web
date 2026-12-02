"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useSaveProjectMutation } from "@/modules/planner/hooks";
import type { Project } from "@/services/planner-service";

export const PROJECT_COLORS = ["#2F62D9", "#0B7F72", "#D63A72", "#E8890C", "#7C4DDB", "#16A34A", "#64748B"];

/** Create, edit or archive a project. */
export function ProjectDialog({
  open,
  orgId,
  project,
  onClose,
  onCreated,
}: {
  open: boolean;
  orgId: string;
  project?: Project | null;
  onClose: () => void;
  onCreated?: (p: Project) => void;
}) {
  const t = useTranslations("planner.tasks.project");
  const tf = useTranslations("planner.tasks.form");
  const toast = useToast();
  const save = useSaveProjectMutation(orgId);
  const [name, setName] = useState("");
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [note, setNote] = useState("");
  const [archived, setArchived] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(project?.name ?? "");
    setColor(project?.color || PROJECT_COLORS[0]);
    setNote(project?.note ?? "");
    setArchived(project?.archived ?? false);
  }, [open, project]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    save.mutate(
      {
        id: project?.id,
        input: { name: name.trim(), color, note: note.trim(), archived, budget_id: project?.budget_id ?? "" },
      },
      {
        onSuccess: (p) => {
          toast.success(tf("saved"));
          if (!project) onCreated?.(p);
          onClose();
        },
        onError: () => toast.error(tf("saveError")),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{project ? t("editTitle") : t("createTitle")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="project-name">{t("name")}</Label>
            <Input id="project-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label>{t("color")}</Label>
            <div className="flex flex-wrap gap-2">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  className={cn("h-7 w-7 rounded-full border-2", color === c ? "border-foreground" : "border-transparent")}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-note">{t("note")}</Label>
            <textarea
              id="project-note"
              rows={2}
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>
          {project ? (
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
              {t("archived")}
            </label>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {tf("cancel")}
            </Button>
            <Button type="submit" disabled={!name.trim() || save.isPending}>
              {tf("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
