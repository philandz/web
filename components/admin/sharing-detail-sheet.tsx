"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { Sheet, SheetBody, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatDate, formatDateTime, parseIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { sharingService, type ActivityLogEntry, type ParticipantInfo } from "@/services/sharing-service";

const ACTIONS = [
  ["EXPENSE_CREATED", "actionExpenseCreated"],
  ["EXPENSE_DELETED", "actionExpenseDeleted"],
  ["MEMBER_ADDED", "actionMemberAdded"],
  ["MEMBER_REMOVED", "actionMemberRemoved"],
  ["SETTLEMENT", "actionSettlement"],
] as const;

/** Start of the picked day, and the last second of the picked day, as unix seconds. */
function dayRange(from: string, to: string): { dateFromUnix?: number; dateToUnix?: number } {
  const f = from ? parseIsoDate(from) : null;
  const e = to ? parseIsoDate(to) : null;
  return {
    dateFromUnix: f ? Math.floor(f.getTime() / 1000) : undefined,
    dateToUnix: e ? Math.floor(e.getTime() / 1000) + 86_399 : undefined,
  };
}

function ActionBadge({ action }: { action: string }) {
  const destructive = action.includes("DELETE") || action.includes("REMOVE");
  const create = action.includes("CREATE") || action.includes("ADD");
  return (
    <Badge
      variant={create ? "default" : destructive ? "secondary" : "outline"}
      className={cn("capitalize", destructive && "border-red-200 text-red-700 dark:border-red-800 dark:text-red-400")}
    >
      {action.replace(/_/g, " ").toLowerCase()}
    </Badge>
  );
}

function activityNote(entry: ActivityLogEntry): string {
  try {
    const parsed = JSON.parse(entry.metadataJson);
    return parsed.note ?? parsed.description ?? entry.metadataJson;
  } catch {
    return entry.metadataJson;
  }
}

interface SharingDetailSheetProps {
  budget: { id: string; name: string } | null;
  onClose: () => void;
}

/** Members and recent activity of one group budget; the date and action filters narrow the activity. */
export function SharingDetailSheet({ budget, onClose }: SharingDetailSheetProps) {
  const t = useTranslations("admin.sharing");
  const locale = useLocale();
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [action, setAction] = useState("");
  const { dateFromUnix, dateToUnix } = dayRange(dateFrom, dateTo);

  const participants = useQuery({
    queryKey: ["sharing-participants", budget?.id],
    queryFn: () => sharingService.listParticipants(budget!.id),
    enabled: Boolean(budget),
  });
  const activity = useQuery({
    queryKey: ["sharing-activity", budget?.id, dateFromUnix, dateToUnix, action],
    queryFn: () =>
      sharingService.listActivity({ budgetId: budget!.id, limit: 50, dateFromUnix, dateToUnix, action: action || undefined }),
    enabled: Boolean(budget),
  });

  const members: ParticipantInfo[] = participants.data ?? [];
  const entries: ActivityLogEntry[] = activity.data ?? [];

  return (
    <Sheet open={Boolean(budget)} onOpenChange={(open) => !open && onClose()}>
      {budget ? (
        <SheetContent className="sm:max-w-2xl" aria-label={budget.name}>
          <SheetHeader>
            <SheetTitle>{budget.name}</SheetTitle>
            <SheetClose onClose={onClose} />
          </SheetHeader>
          <SheetBody className="space-y-6">
            <section aria-labelledby="sharing-members">
              <h3 id="sharing-members" className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t("members")} ({members.length})
              </h3>
              {participants.isLoading ? (
                <p className="text-sm text-muted-foreground">{t("loading")}</p>
              ) : members.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noMembers")}</p>
              ) : (
                <ul className="divide-y divide-border/40 text-sm">
                  {members.map((m) => (
                    <li key={m.participantId} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground">{m.displayName}</span>
                        <span className="block text-xs text-muted-foreground">
                          {m.joinedAt ? formatDate(m.joinedAt, locale) : "—"}
                        </span>
                      </span>
                      {m.revoked ? (
                        <Badge variant="secondary" className="border-red-200 text-xs text-red-700 dark:border-red-800 dark:text-red-400">{t("revoked")}</Badge>
                      ) : (
                        <Badge variant="default" className="text-xs">{t("active")}</Badge>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="sharing-activity">
              <h3 id="sharing-activity" className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t("activity")} ({entries.length})
              </h3>
              <div className="mb-3 grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>{t("filter.fromDate")}</Label>
                  <DatePicker aria-label={t("filter.fromDate")} value={dateFrom} max={dateTo || undefined} onChange={setDateFrom} clearable />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("filter.toDate")}</Label>
                  <DatePicker aria-label={t("filter.toDate")} value={dateTo} min={dateFrom || undefined} onChange={setDateTo} clearable />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("filter.actionType")}</Label>
                  <SelectNative value={action} onValueChange={setAction} aria-label={t("filter.actionType")}>
                    <option value="">{t("filter.allActions")}</option>
                    {ACTIONS.map(([value, key]) => (
                      <option key={value} value={value}>{t(`filter.${key}`)}</option>
                    ))}
                  </SelectNative>
                </div>
              </div>
              {activity.isLoading ? (
                <p className="text-sm text-muted-foreground">{t("loading")}</p>
              ) : entries.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noActivity")}</p>
              ) : (
                <ul className="divide-y divide-border/40 text-sm">
                  {entries.map((a) => (
                    <li key={a.id} className="space-y-1 py-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <ActionBadge action={a.action} />
                        <span className="text-xs text-muted-foreground">
                          {a.actorDisplayName} · {formatDateTime(a.createdAt, locale)}
                        </span>
                      </div>
                      <p className="break-words text-xs text-muted-foreground">{activityNote(a)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </SheetBody>
        </SheetContent>
      ) : null}
    </Sheet>
  );
}
