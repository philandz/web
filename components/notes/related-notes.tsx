"use client";

import { useTranslations } from "next-intl";
import { NotebookPen, Plus } from "lucide-react";

import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { useNotesQuery } from "@/modules/notes/hooks";
import { useVisibleModules } from "@/modules/workspace/hooks";
import type { LinkKind } from "@/services/notes-service";

/** Notes linked to a task, a date… and a way to write one (Life OS M7.3). Hidden when Notes is off. */
export function RelatedNotes({
  orgId,
  kind,
  refId,
  title,
}: {
  orgId: string;
  kind: LinkKind;
  refId: string;
  /** Title for a new note about the item. */
  title: string;
}) {
  const t = useTranslations("notes.related");
  const router = useRouter();
  const on = useVisibleModules().has("notes");
  const { data: notes = [] } = useNotesQuery(orgId, { linkKind: kind, linkId: refId, limit: 20 }, on);
  if (!on) return null;
  const add = `${routes.notes}?new=1&link=${kind}:${encodeURIComponent(refId)}&title=${encodeURIComponent(title)}`;
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <NotebookPen className="h-3.5 w-3.5" style={{ color: "hsl(var(--module-notes))" }} />
        {t("title")}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {notes.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => router.push(`${routes.notes}?id=${n.id}`)}
            className="max-w-full truncate rounded-full px-2.5 py-1 text-xs hover:underline"
            style={{ background: "hsl(var(--module-notes) / 0.12)", color: "hsl(var(--module-notes))" }}
          >
            {n.title || t("untitled")}
          </button>
        ))}
        <button
          type="button"
          onClick={() => router.push(add)}
          className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <Plus className="h-3 w-3" />
          {t("add")}
        </button>
      </div>
    </div>
  );
}
