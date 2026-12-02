"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Copy } from "lucide-react";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDmy } from "@/lib/date/calendar";
import { useCreateIcsTokenMutation, useIcsTokensQuery, useRevokeIcsTokenMutation } from "@/modules/planner/hooks";
import { icsFeedUrl } from "@/services/planner-service";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:9000";

/** Secret ICS links for calendar apps (Life OS M4.5). The token is shown once, then only its label. */
export function IcsDialog({ open, orgId, onClose }: { open: boolean; orgId: string; onClose: () => void }) {
  const t = useTranslations("planner.calendar.ics");
  const toast = useToast();
  const { data: tokens = [] } = useIcsTokensQuery(orgId, open);
  const create = useCreateIcsTokenMutation(orgId);
  const revoke = useRevokeIcsTokenMutation(orgId);
  const [label, setLabel] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("copied"));
    } catch {
      toast.error(t("error"));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setFresh(null);
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-1 text-sm">
          <p className="text-muted-foreground">{t("body")}</p>
          <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-amber-700 dark:text-amber-300">{t("warning")}</p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate(label.trim(), {
                onSuccess: (res) => {
                  setFresh(icsFeedUrl(res.token, API_BASE));
                  setLabel("");
                },
                onError: () => toast.error(t("error")),
              });
            }}
          >
            <Input value={label} maxLength={80} placeholder={t("label")} aria-label={t("label")} onChange={(e) => setLabel(e.target.value)} />
            <Button type="submit" disabled={create.isPending}>
              {t("create")}
            </Button>
          </form>
          {fresh ? (
            <div className="space-y-1.5">
              <p className="font-medium text-foreground">{t("newLink")}</p>
              <div className="flex gap-2">
                <Input readOnly value={fresh} onFocus={(e) => e.currentTarget.select()} aria-label={t("newLink")} />
                <Button type="button" variant="outline" onClick={() => copy(fresh)} aria-label={t("copy")}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : null}
          <div className="space-y-1.5">
            <p className="font-medium text-foreground">{t("links")}</p>
            {tokens.length === 0 ? (
              <p className="text-muted-foreground">{t("none")}</p>
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border">
                {tokens.map((tok) => (
                  <li key={tok.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <div>
                      <p className="text-foreground">{tok.label || "—"}</p>
                      <p className="text-xs text-muted-foreground">
                        {tok.last_used_at
                          ? t("lastUsed", { date: formatDmy(new Date(tok.last_used_at * 1000).toISOString().slice(0, 10)) })
                          : t("neverUsed")}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive"
                      disabled={revoke.isPending}
                      onClick={() =>
                        revoke.mutate(tok.id, {
                          onSuccess: () => toast.success(t("revoked")),
                          onError: () => toast.error(t("error")),
                        })
                      }
                    >
                      {t("revoke")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
