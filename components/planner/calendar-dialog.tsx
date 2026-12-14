"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useDeleteCalendarMutation, useSaveCalendarMutation } from "@/modules/planner/hooks";
import type { Calendar } from "@/services/planner-service";

import { PROJECT_COLORS } from "./project-dialog";

/** Create, rename/recolour or delete a calendar. The default calendar cannot be deleted. */
export function CalendarDialog({
  open,
  orgId,
  calendar,
  onClose,
}: {
  open: boolean;
  orgId: string;
  calendar?: Calendar | null;
  onClose: () => void;
}) {
  const t = useTranslations("planner.calendar.calendarForm");
  const te = useTranslations("planner.calendar.event");
  const toast = useToast();
  const save = useSaveCalendarMutation(orgId);
  const remove = useDeleteCalendarMutation();
  const [name, setName] = useState("");
  const [color, setColor] = useState(PROJECT_COLORS[0]);

  useEffect(() => {
    if (!open) return;
    setName(calendar?.name ?? "");
    setColor(calendar?.color || PROJECT_COLORS[1]);
  }, [open, calendar]);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{calendar ? t("editTitle") : t("createTitle")}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4 py-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            save.mutate(
              { id: calendar?.id, input: { name: name.trim(), color } },
              {
                onSuccess: () => {
                  toast.success(te("saved"));
                  onClose();
                },
                onError: () => toast.error(te("saveError")),
              },
            );
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="calendar-name">{t("name")}</Label>
            <Input id="calendar-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} autoFocus />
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
          {calendar?.is_default ? <p className="text-xs text-muted-foreground">{t("defaultHint")}</p> : null}
          <DialogFooter className="gap-2 sm:justify-between">
            {calendar && !calendar.is_default ? (
              <Button
                type="button"
                variant="outline"
                className="text-destructive"
                title={t("deleteBody")}
                onClick={() =>
                  remove.mutate(calendar.id, {
                    onSuccess: () => {
                      toast.success(te("deleted"));
                      onClose();
                    },
                    onError: () => toast.error(te("deleteError")),
                  })
                }
              >
                {t("delete")}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                {te("cancel")}
              </Button>
              <Button type="submit" disabled={!name.trim() || save.isPending}>
                {te("save")}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
