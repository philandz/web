"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Archive, Download, FilePlus2, NotebookPen, Pin, Search } from "lucide-react";

import { ModuleGate } from "@/components/focus/module-gate";
import { EMPTY_NOTE, NoteEditor } from "@/components/notes/note-editor";
import { EmptyState } from "@/components/state/empty-state";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { useAuthStore } from "@/lib/auth-store";
import { formatDmy, todayYmd } from "@/lib/date/calendar";
import { downloadText, notesToMarkdown } from "@/lib/notes/markdown";
import { NOTE_TEMPLATES, type NoteTemplate } from "@/lib/notes/templates";
import { cn } from "@/lib/utils";
import { useNotesQuery, useNoteTagsQuery } from "@/modules/notes/hooks";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";
import { LINK_KINDS, notesService, type LinkKind, type Note, type NoteInput } from "@/services/notes-service";

/** Notes of the org (Life OS M7): list and search on the left, the editor on the right. */
export default function NotesPage() {
  return (
    <div className="animate-fade-in-up">
      <ModuleGate moduleKey="notes" ns="notes">
        {(orgId) => <NotesBody orgId={orgId} />}
      </ModuleGate>
    </div>
  );
}

function NotesBody({ orgId }: { orgId: string }) {
  const t = useTranslations("notes");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const me = useAuthStore((s) => s.profile?.id ?? "");
  const role = useTenantContext().orgRole;
  const manages = role === "owner" || role === "admin";

  const selectedId = params.get("id");
  const isNew = params.get("new") === "1";
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [archived, setArchived] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setQuery(q.trim()), 300);
    return () => window.clearTimeout(id);
  }, [q]);

  const { data: notes = [], isLoading } = useNotesQuery(orgId, { q: query, tag, includeArchived: archived });
  const { data: tags = [] } = useNoteTagsQuery(orgId);

  // A new note: template, and what it is about when opened from a task or a date.
  const seed = useMemo<NoteInput>(() => {
    if (!isNew) return EMPTY_NOTE;
    const template = (params.get("template") ?? "blank") as NoteTemplate;
    const today = formatDmy(todayYmd());
    const [kind, ref] = (params.get("link") ?? "").split(":");
    const links = LINK_KINDS.includes(kind as LinkKind) && ref ? [{ kind: kind as LinkKind, ref_id: ref }] : [];
    const body = NOTE_TEMPLATES.includes(template) && template !== "blank" ? t(`templates.${template}.body`, { date: today }) : "";
    const known = NOTE_TEMPLATES.includes(template);
    const title = params.get("title") ?? (known && template !== "blank" ? t(`templates.${template}.title`, { date: today }) : "");
    return { ...EMPTY_NOTE, title, body, links, tags: known && template !== "blank" ? [t(`templates.${template}.tag`)] : [] };
  }, [isNew, params, t]);

  const open = (id: string | null, extra = "") => router.replace(`${routes.notes}${id ? `?id=${id}` : extra}`);
  const startNew = (template: NoteTemplate) => open(null, `?new=1&template=${template}`);
  const canEdit = (n: Note | null) => !n || manages || n.created_by === me;
  const showEditor = Boolean(selectedId) || isNew;
  const date = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { day: "numeric", month: "short", timeZone: "Asia/Ho_Chi_Minh" });

  async function exportAll() {
    try {
      const full = await Promise.all(notes.slice(0, 100).map((n) => notesService.get(n.id)));
      downloadText(`notes-${todayYmd()}.md`, notesToMarkdown(full));
    } catch {
      toast.error(t("exportError"));
    }
  }

  return (
    <div className="surface-panel grid min-h-[calc(100vh-7rem)] overflow-hidden rounded-2xl md:grid-cols-[20rem_minmax(0,1fr)]">
      {/* List */}
      <aside className={cn("flex min-h-0 flex-col border-border/60 md:border-r", showEditor && "hidden md:flex")}>
        <div className="space-y-3 border-b border-border/60 p-3">
          <div className="flex items-center gap-2">
            <h1 className="flex flex-1 items-center gap-2 text-lg font-semibold text-foreground">
              <NotebookPen className="h-5 w-5" style={{ color: "hsl(var(--module-notes))" }} />
              {t("title")}
            </h1>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm">
                  <FilePlus2 className="mr-1 h-4 w-4" />
                  {t("new")}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {NOTE_TEMPLATES.map((k) => (
                  <DropdownMenuItem key={k} onClick={() => startNew(k)}>
                    {t(`templates.${k}.name`)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("search")}
              aria-label={t("search")}
              className="h-9 w-full rounded-xl border border-input bg-background pl-8 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          {tags.length ? (
            <div className="flex max-h-16 flex-wrap gap-1 overflow-y-auto">
              {tags.slice(0, 30).map((x) => (
                <button
                  key={x.tag}
                  type="button"
                  aria-pressed={tag === x.tag}
                  onClick={() => setTag(tag === x.tag ? "" : x.tag)}
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs",
                    tag === x.tag ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
                  )}
                >
                  #{x.tag} <span className="opacity-70">{x.count}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {isLoading ? (
            <p className="p-3 text-sm text-muted-foreground">{t("loading")}</p>
          ) : notes.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">{query || tag ? t("noMatch") : t("empty")}</p>
          ) : (
            <ul className="space-y-1">
              {notes.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => open(n.id)}
                    className={cn(
                      "w-full rounded-xl px-3 py-2.5 text-left transition",
                      n.id === selectedId ? "bg-primary/10" : "hover:bg-muted",
                    )}
                  >
                    <span className="flex items-center gap-1.5">
                      {n.pinned ? <Pin className="h-3.5 w-3.5 shrink-0 text-primary" /> : null}
                      {n.archived ? <Archive className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /> : null}
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{n.title || t("untitled")}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{date.format(new Date(n.updated_at * 1000))}</span>
                    </span>
                    {n.excerpt ? <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.excerpt}</span> : null}
                    {n.tags.length ? (
                      <span className="mt-1 block truncate text-[11px] text-muted-foreground/80">{n.tags.map((x) => `#${x}`).join(" ")}</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border/60 px-3 py-2 text-xs text-muted-foreground">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
            {t("showArchived")}
          </label>
          {notes.length ? (
            <button type="button" onClick={exportAll} className="inline-flex items-center gap-1 hover:text-foreground">
              <Download className="h-3.5 w-3.5" />
              {t("exportAll")}
            </button>
          ) : null}
        </div>
      </aside>

      {/* Editor */}
      <section className={cn("min-w-0", !showEditor && "hidden md:block")}>
        {showEditor ? (
          <NoteEditor
            orgId={orgId}
            noteId={selectedId}
            seed={seed}
            canEdit={canEdit}
            onCreated={(n) => open(n.id)}
            onDeleted={() => open(null)}
            onBack={() => open(null)}
          />
        ) : (
          <div className="flex h-full items-center justify-center p-6">
            <EmptyState
              scene="empty-notes"
              title={t("pickTitle")}
              description={t("pickBody")}
              action={<Button onClick={() => startNew("blank")}>{t("new")}</Button>}
            />
          </div>
        )}
      </section>
    </div>
  );
}
