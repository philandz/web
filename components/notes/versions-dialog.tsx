"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { History } from "lucide-react";

import { MarkdownView } from "@/components/notes/markdown-view";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useNoteVersionQuery, useNoteVersionsQuery, useRestoreNoteMutation } from "@/modules/notes/hooks";
import type { Note } from "@/services/notes-service";

/** Earlier states of a note; one can be read and put back. */
export function VersionsDialog({
  note,
  open,
  canEdit,
  onClose,
  onRestored,
}: {
  note: Note;
  open: boolean;
  canEdit: boolean;
  onClose: () => void;
  onRestored: (n: Note) => void;
}) {
  const t = useTranslations("notes.versions");
  const locale = useLocale();
  const toast = useToast();
  const { data: versions = [], isLoading } = useNoteVersionsQuery(open ? note.id : null);
  const [picked, setPicked] = useState<number | null>(null);
  const { data: version } = useNoteVersionQuery(open ? note.id : null, picked);
  const restore = useRestoreNoteMutation();
  const when = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  });

  useEffect(() => {
    if (open) setPicked(null);
  }, [open, note.id]);
  useEffect(() => {
    if (open && picked === null && versions.length) setPicked(versions[0].version);
  }, [open, picked, versions]);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            {t("title")}
          </DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        ) : versions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("none")}</p>
        ) : (
          <div className="grid max-h-[70vh] gap-4 md:grid-cols-[14rem_minmax(0,1fr)]">
            <ul className="space-y-1 overflow-y-auto">
              {versions.map((v) => (
                <li key={v.version}>
                  <button
                    type="button"
                    onClick={() => setPicked(v.version)}
                    className={cn(
                      "w-full rounded-xl px-3 py-2 text-left text-sm",
                      picked === v.version ? "bg-primary/10 text-primary" : "hover:bg-muted",
                    )}
                  >
                    <span className="block font-medium">{when.format(new Date(v.created_at * 1000))}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {t("meta", { version: v.version, size: v.size })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="min-w-0 overflow-y-auto rounded-xl border border-border p-4">
              {version ? (
                <>
                  <p className="mb-3 text-lg font-semibold text-foreground">{version.title}</p>
                  <MarkdownView source={version.body} />
                </>
              ) : (
                <p className="text-sm text-muted-foreground">{t("loading")}</p>
              )}
            </div>
          </div>
        )}
        {canEdit && version ? (
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              {t("close")}
            </Button>
            <Button
              disabled={restore.isPending}
              onClick={() =>
                restore.mutate(
                  { id: note.id, version: version.version, expectedVersion: note.version },
                  {
                    onSuccess: (n) => {
                      toast.success(t("restored"));
                      onRestored(n);
                      onClose();
                    },
                    onError: () => toast.error(t("restoreError")),
                  },
                )
              }
            >
              {t("restore")}
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
