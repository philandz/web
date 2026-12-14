"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Archive,
  ArrowLeft,
  Bold,
  CalendarHeart,
  CheckSquare,
  Code,
  Columns2,
  Download,
  Eye,
  FolderKanban,
  Heading2,
  History,
  Italic,
  Link2,
  List,
  ListTodo,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Repeat2,
  Trash2,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";

import { MarkdownView } from "@/components/notes/markdown-view";
import { VersionsDialog } from "@/components/notes/versions-dialog";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SelectNative } from "@/components/ui/select";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/http/errors";
import { downloadText, fileName, insertAt, noteToMarkdown, parseTags } from "@/lib/notes/markdown";
import { cn } from "@/lib/utils";
import { useDeleteNoteMutation, useNoteQuery, useSaveNoteMutation } from "@/modules/notes/hooks";
import { dropDraft, keepDraft, keptDraft, queueNoteUpdate, rememberVersion } from "@/modules/notes/save-queue";
import { useTaskQuery, useTasksQuery } from "@/modules/planner/hooks";
import { useVisibleModules } from "@/modules/workspace/hooks";
import { normalizeNote, notesService, type LinkKind, type Note, type NoteInput, type NoteLink } from "@/services/notes-service";

const AUTOSAVE_MS = 1200;
type Status = "idle" | "saving" | "saved" | "error" | "conflict";
type View = "edit" | "preview" | "split";

const LINK_ICON: Record<LinkKind, LucideIcon> = {
  task: ListTodo,
  date: CalendarHeart,
  project: FolderKanban,
  event: CalendarHeart,
  budget: Wallet,
  habit: Repeat2,
};

export const EMPTY_NOTE: NoteInput = { title: "", body: "", tags: [], pinned: false, archived: false, links: [] };

const inputOf = (n: Note): NoteInput => ({
  title: n.title,
  body: n.body,
  tags: n.tags,
  pinned: n.pinned,
  archived: n.archived,
  links: n.links,
});

const same = (a: NoteInput, b: NoteInput) =>
  a.title === b.title &&
  a.body === b.body &&
  a.pinned === b.pinned &&
  a.archived === b.archived &&
  a.tags.join("\n") === b.tags.join("\n") &&
  a.links.map((l) => `${l.kind}:${l.ref_id}`).join() === b.links.map((l) => `${l.kind}:${l.ref_id}`).join();

const isConflict = (e: unknown) => e instanceof ApiError && (e.status === 409 || e.code === "aborted");

/**
 * Edits one note with autosave. A new note (`noteId` null) is created by its first save.
 * Saves carry the version they were edited from: a newer save by someone else stops autosave and
 * asks what to do instead of overwriting it.
 */
export function NoteEditor({
  orgId,
  noteId,
  seed,
  canEdit,
  onCreated,
  onDeleted,
  onBack,
}: {
  orgId: string;
  noteId: string | null;
  /** Starting content of a new note (template, links from where it was opened). */
  seed?: NoteInput;
  canEdit: (n: Note | null) => boolean;
  onCreated: (n: Note) => void;
  onDeleted: () => void;
  onBack?: () => void;
}) {
  const t = useTranslations("notes.editor");
  const toast = useToast();
  const router = useRouter();
  const planner = useVisibleModules().has("planner");
  const { data: loaded, isLoading, isError, refetch } = useNoteQuery(noteId);
  const save = useSaveNoteMutation(orgId);
  const remove = useDeleteNoteMutation();

  const [base, setBase] = useState<Note | null>(null);
  const [draft, setDraft] = useState<NoteInput>(seed ?? EMPTY_NOTE);
  const [status, setStatus] = useState<Status>("idle");
  const [view, setView] = useState<View>(noteId ? "preview" : "edit");
  const [tagText, setTagText] = useState("");
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [linking, setLinking] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  // The id a new note just got: the page then selects it, which is not "another note".
  const justCreated = useRef<string | null>(null);

  const baseId = useRef<string | null>(null);
  baseId.current = base?.id ?? null;

  // A different note (or another new one): start from what the server has, or the seed.
  useEffect(() => {
    // The note just created here is now selected: keep editing it as is.
    if (noteId && noteId === baseId.current) {
      justCreated.current = null;
      return;
    }
    setBase(null);
    setStatus("idle");
    setTagText("");
    // Never keep the previous note's text while the next one loads: it could be saved as new.
    setDraft(noteId ? EMPTY_NOTE : (seed ?? EMPTY_NOTE));
    if (!noteId) setView("edit");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId, seed]);
  useEffect(() => {
    if (loaded && loaded.id === noteId && (!base || base.id !== loaded.id)) {
      rememberVersion(loaded.id, loaded.version);
      setBase(loaded);
      // Text that could not be saved last time (see the cleanup below) comes back, flagged.
      const kept = keptDraft(loaded.id);
      if (kept && !same(kept, inputOf(loaded))) {
        setDraft(kept);
        setView("edit");
        setStatus("conflict");
        return;
      }
      if (kept) dropDraft(loaded.id);
      setDraft(inputOf(loaded));
      setView(loaded.body.trim() ? "preview" : "edit");
    }
  }, [loaded, noteId, base]);

  const editable = canEdit(base);
  const baseInput = useMemo(() => (base ? inputOf(base) : (seed ?? EMPTY_NOTE)), [base, seed]);
  const dirty = !same(draft, baseInput);
  const empty = !draft.title.trim() && !draft.body.trim();

  const doSave = useCallback(
    (input: NoteInput, expectedVersion?: number) => {
      setStatus("saving");
      save.mutate(
        { id: base?.id, input, expectedVersion: expectedVersion ?? base?.version ?? 0 },
        {
          onSuccess: (n) => {
            dropDraft(n.id);
            setBase(n);
            setStatus("saved");
            if (!base) {
              justCreated.current = n.id;
              onCreated(n);
            }
          },
          onError: (e) => setStatus(isConflict(e) ? "conflict" : "error"),
        },
      );
    },
    [base, save, onCreated],
  );

  // Autosave once typing pauses; one save at a time.
  useEffect(() => {
    // A selected note saves only once it has loaded.
    if (!editable || !dirty || empty || save.isPending || status === "conflict" || (noteId && !base)) return;
    const id = window.setTimeout(() => doSave(draft), AUTOSAVE_MS);
    return () => window.clearTimeout(id);
  }, [draft, dirty, empty, editable, save.isPending, status, doSave, noteId, base]);

  // Leaving with unsaved text: let the browser ask.
  useEffect(() => {
    if (!dirty || empty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, empty]);

  // Switching notes inside the page: send what was typed since the last save.
  const pending = useRef({ id: "", draft, version: 0, dirty: false });
  pending.current = { id: base?.id ?? "", draft, version: base?.version ?? 0, dirty: dirty && !empty && editable };
  useEffect(
    () => () => {
      const p = pending.current;
      if (!p.dirty || !p.id || p.id === justCreated.current) return;
      // Kept on this device first, so a failed save (409, offline) never loses the text: the
      // note shows it again, as a conflict, when it is reopened.
      keepDraft(p.id, p.draft);
      void queueNoteUpdate(p.id, p.draft, p.version)
        .then(() => dropDraft(p.id))
        .catch(() => undefined);
    },
    [noteId],
  );

  function format(kind: Parameters<typeof insertAt>[3]) {
    const el = bodyRef.current;
    if (!el) return;
    const r = insertAt(draft.body, el.selectionStart, el.selectionEnd, kind);
    setDraft({ ...draft, body: r.text });
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.cursor, r.cursor);
    });
  }

  function addTags(text: string) {
    const next = parseTags(text).filter((x) => !draft.tags.some((y) => y.toLowerCase() === x.toLowerCase()));
    if (next.length) setDraft({ ...draft, tags: [...draft.tags, ...next].slice(0, 20) });
    setTagText("");
  }

  if (noteId && isLoading && !base) return <p className="p-5 text-sm text-muted-foreground">{t("loading")}</p>;
  if (noteId && isError && !base) return <p className="p-5 text-sm text-destructive">{t("loadError")}</p>;

  const statusText =
    status === "saving"
      ? t("saving")
      : status === "error"
        ? t("saveError")
        : dirty && !empty
          ? t("unsaved")
          : base
            ? t("saved")
            : "";

  const tool = (icon: LucideIcon, label: string, kind: Parameters<typeof insertAt>[3]) => {
    const Icon = icon;
    return (
      <button
        key={kind}
        type="button"
        title={label}
        aria-label={label}
        onClick={() => format(kind)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Icon className="h-4 w-4" />
      </button>
    );
  };

  const textarea = (
    <textarea
      ref={bodyRef}
      value={draft.body}
      onChange={(e) => setDraft({ ...draft, body: e.target.value })}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          if (dirty && !empty) doSave(draft);
        }
      }}
      placeholder={t("bodyPlaceholder")}
      aria-label={t("body")}
      spellCheck
      className="min-h-[50vh] w-full flex-1 resize-none bg-transparent font-mono text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground"
    />
  );

  return (
    <div className="flex h-full min-h-[70vh] flex-col">
      {/* Top bar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-border/60 px-3 py-2">
        {onBack ? (
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0 md:hidden" aria-label={t("back")} onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
        ) : null}
        {editable ? (
          <div className="flex rounded-lg bg-muted p-0.5" role="tablist" aria-label={t("viewLabel")}>
            {(
              [
                ["edit", Pencil],
                ["split", Columns2],
                ["preview", Eye],
              ] as const
            ).map(([v, Icon]) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                title={t(`view.${v}`)}
                aria-label={t(`view.${v}`)}
                onClick={() => setView(v)}
                className={cn(
                  "inline-flex h-7 w-8 items-center justify-center rounded-md",
                  v === "split" && "hidden lg:inline-flex",
                  view === v ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        ) : (
          <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">{t("readOnly")}</span>
        )}
        {editable && view !== "preview" ? (
          <div className="flex items-center">
            {tool(Bold, t("tools.bold"), "bold")}
            {tool(Italic, t("tools.italic"), "italic")}
            {tool(Heading2, t("tools.heading"), "heading")}
            {tool(List, t("tools.list"), "list")}
            {tool(CheckSquare, t("tools.check"), "check")}
            {tool(Link2, t("tools.link"), "link")}
            {tool(Code, t("tools.code"), "code")}
          </div>
        ) : null}
        <span className="ml-auto text-xs text-muted-foreground" aria-live="polite">
          {statusText}
        </span>
        {editable ? (
          <Button
            size="sm"
            variant="ghost"
            className="h-8 w-8 p-0"
            aria-pressed={draft.pinned}
            aria-label={draft.pinned ? t("unpin") : t("pin")}
            title={draft.pinned ? t("unpin") : t("pin")}
            onClick={() => setDraft({ ...draft, pinned: !draft.pinned })}
          >
            {draft.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
          </Button>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label={t("more")}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {base ? (
              <DropdownMenuItem onClick={() => setVersionsOpen(true)}>
                <History className="mr-2 h-4 w-4" />
                {t("versions")}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              onClick={() =>
                downloadText(
                  fileName(draft.title || t("untitled")),
                  noteToMarkdown(normalizeNote({ ...base, ...draft })),
                )
              }
            >
              <Download className="mr-2 h-4 w-4" />
              {t("export")}
            </DropdownMenuItem>
            {editable && base ? (
              <DropdownMenuItem onClick={() => setDraft({ ...draft, archived: !draft.archived })}>
                <Archive className="mr-2 h-4 w-4" />
                {draft.archived ? t("unarchive") : t("archive")}
              </DropdownMenuItem>
            ) : null}
            {editable && base ? (
              <DropdownMenuItem onClick={() => setDeleting(true)} className="text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                {t("delete")}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {status === "conflict" ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-warn/30 bg-warn/10 px-4 py-2 text-sm text-foreground">
          <span className="flex-1">{t("conflict")}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              const fresh = await refetch();
              if (fresh.data) {
                dropDraft(fresh.data.id);
                setBase(fresh.data);
                setDraft(inputOf(fresh.data));
              }
              setStatus("idle");
            }}
          >
            {t("conflictReload")}
          </Button>
          <Button size="sm" onClick={() => doSave(draft, 0)}>
            {t("conflictKeepMine")}
          </Button>
        </div>
      ) : null}
      {status === "error" ? (
        <div className="flex items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-sm">
          <span className="flex-1">{t("saveErrorLong")}</span>
          <Button size="sm" variant="outline" onClick={() => doSave(draft)}>
            {t("retry")}
          </Button>
        </div>
      ) : null}
      {draft.archived ? (
        <p className="border-b border-border/60 bg-muted/50 px-4 py-1.5 text-xs text-muted-foreground">{t("archivedNote")}</p>
      ) : null}

      {/* Title, tags, links */}
      <div className="space-y-2 px-4 pb-2 pt-4 md:px-6">
        <input
          value={draft.title}
          readOnly={!editable}
          onChange={(e) => setDraft({ ...draft, title: e.target.value.slice(0, 200) })}
          placeholder={t("titlePlaceholder")}
          aria-label={t("title")}
          className="w-full bg-transparent text-2xl font-semibold text-foreground outline-none placeholder:text-muted-foreground/60"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {draft.tags.map((tag) => (
            <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-foreground">
              #{tag}
              {editable ? (
                <button
                  type="button"
                  aria-label={t("removeTag", { tag })}
                  onClick={() => setDraft({ ...draft, tags: draft.tags.filter((x) => x !== tag) })}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              ) : null}
            </span>
          ))}
          {editable ? (
            <input
              value={tagText}
              onChange={(e) => {
                const v = e.target.value;
                if (/[,\n]$/.test(v)) addTags(v);
                else setTagText(v);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addTags(tagText);
                }
                if (e.key === "Backspace" && !tagText && draft.tags.length) {
                  setDraft({ ...draft, tags: draft.tags.slice(0, -1) });
                }
              }}
              onBlur={() => tagText && addTags(tagText)}
              placeholder={draft.tags.length ? "" : t("tagsPlaceholder")}
              aria-label={t("tags")}
              className="min-w-24 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/70"
            />
          ) : null}
        </div>
        {draft.links.length || (editable && planner) ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {draft.links.map((l) => (
              <LinkChip
                key={`${l.kind}:${l.ref_id}`}
                link={l}
                onOpen={() => router.push(linkHref(l))}
                onRemove={
                  editable
                    ? () => setDraft({ ...draft, links: draft.links.filter((x) => x.kind !== l.kind || x.ref_id !== l.ref_id) })
                    : undefined
                }
              />
            ))}
            {editable && planner ? (
              linking ? (
                <TaskPicker
                  orgId={orgId}
                  exclude={draft.links.filter((l) => l.kind === "task").map((l) => l.ref_id)}
                  onPick={(id) => {
                    if (id) setDraft({ ...draft, links: [...draft.links, { kind: "task", ref_id: id }] });
                    setLinking(false);
                  }}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setLinking(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Link2 className="h-3 w-3" />
                  {t("linkTask")}
                </button>
              )
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Body */}
      <div
        className={cn(
          "flex min-h-0 flex-1 gap-6 px-4 pb-6 md:px-6",
          view === "split" ? "lg:grid lg:grid-cols-2" : "flex-col",
        )}
      >
        {editable && view !== "preview" ? textarea : null}
        {!editable || view !== "edit" ? (
          <div className={cn("min-w-0", view === "split" && "hidden border-l border-border/60 pl-6 lg:block")}>
            {draft.body.trim() ? (
              <MarkdownView source={draft.body} />
            ) : (
              <p className="text-sm text-muted-foreground">{t("emptyBody")}</p>
            )}
          </div>
        ) : null}
      </div>

      {base ? (
        <VersionsDialog
          note={base}
          open={versionsOpen}
          canEdit={editable}
          onClose={() => setVersionsOpen(false)}
          onRestored={(n) => {
            setBase(n);
            setDraft(inputOf(n));
            setStatus("saved");
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        destructive
        title={t("deleteTitle")}
        description={t("deleteBody", { title: draft.title || t("untitled") })}
        confirmLabel={t("delete")}
        loading={remove.isPending}
        onConfirm={() =>
          base &&
          remove.mutate(base.id, {
            onSuccess: () => {
              setDeleting(false);
              onDeleted();
            },
            onError: () => toast.error(t("deleteError")),
          })
        }
      />
    </div>
  );
}

export function linkHref(l: NoteLink): string {
  switch (l.kind) {
    case "task":
      return `${routes.tasks}?focus=${encodeURIComponent(l.ref_id)}`;
    case "date":
      return `${routes.dates}?focus=${encodeURIComponent(l.ref_id)}`;
    case "event":
      return routes.calendar;
    case "project":
      return routes.tasks;
    case "budget":
      return routes.budgetDetail(l.ref_id);
    case "habit":
      return routes.habits;
  }
}

/** A linked item; tasks show their title. */
function LinkChip({ link, onOpen, onRemove }: { link: NoteLink; onOpen: () => void; onRemove?: () => void }) {
  const t = useTranslations("notes.editor");
  const planner = useVisibleModules().has("planner");
  const { data: task } = useTaskQuery(link.kind === "task" ? link.ref_id : null, planner);
  const Icon = LINK_ICON[link.kind] ?? Link2;
  const label = link.kind === "task" && task ? task.title : t(`linkKinds.${link.kind}`);
  return (
    <span
      className="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs"
      style={{ background: "hsl(var(--module-planner) / 0.12)", color: "hsl(var(--module-planner))" }}
    >
      <button type="button" onClick={onOpen} className="inline-flex min-w-0 items-center gap-1 hover:underline">
        <Icon className="h-3 w-3 shrink-0" />
        <span className="truncate">{label}</span>
      </button>
      {onRemove ? (
        <button type="button" aria-label={t("unlink")} onClick={onRemove} className="opacity-70 hover:opacity-100">
          <X className="h-3 w-3" />
        </button>
      ) : null}
    </span>
  );
}

function TaskPicker({ orgId, exclude, onPick }: { orgId: string; exclude: string[]; onPick: (id: string) => void }) {
  const t = useTranslations("notes.editor");
  const { data: tasks = [] } = useTasksQuery(orgId, { view: "all" });
  const open = tasks.filter((x) => x.status === "open" && !exclude.includes(x.id)).slice(0, 300);
  return (
    <SelectNative value="" onValueChange={onPick} aria-label={t("linkTask")} className="w-64">
      <option value="">{t("pickTask")}</option>
      {open.map((x) => (
        <option key={x.id} value={x.id}>
          {x.title}
        </option>
      ))}
    </SelectNative>
  );
}
