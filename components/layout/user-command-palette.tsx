"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CornerDownLeft, Plus, Search, Wrench } from "lucide-react";

import { useToast } from "@/components/state/toast-provider";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { useAuthStore } from "@/lib/auth-store";
import { matchTool, TOOLS } from "@/lib/tools/registry";
import { cn } from "@/lib/utils";
import { useSaveTaskMutation } from "@/modules/planner/hooks";
import { useVisibleModules } from "@/modules/workspace/hooks";

const OPEN_EVENT = "philandz:palette";

/** Opens the palette from anywhere (buttons in the sidebar and the phone header). */
export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function PaletteTrigger({ compact }: { compact?: boolean }) {
  const t = useTranslations("tools.palette");
  if (compact) {
    return (
      <button
        type="button"
        onClick={openCommandPalette}
        className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label={t("title")}
      >
        <Search className="h-5 w-5" />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={openCommandPalette}
      className="mb-2 inline-flex h-9 w-full items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
      aria-haspopup="dialog"
    >
      <Search className="h-4 w-4" aria-hidden />
      <span className="flex-1 truncate text-left">{t("trigger")}</span>
      <kbd className="rounded border border-border bg-muted px-1.5 font-mono text-[10px]">⌘K</kbd>
    </button>
  );
}

interface Item {
  key: string;
  group: "actions" | "pages" | "tools";
  title: string;
  run: () => void;
  icon: typeof Search;
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable;
}

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();

/**
 * User-side quick find (Ctrl/⌘+K or "/"), same keys as the admin console's: jump to a page or a
 * tool, or add the typed text as an Inbox task (Life OS M5.5). Mounted once in the app shell.
 */
export function UserCommandPalette() {
  const t = useTranslations("tools.palette");
  const tShell = useTranslations("dashboard.shell");
  const tTools = useTranslations("tools.items");
  const router = useRouter();
  const toast = useToast();
  const orgId = useAuthStore((s) => s.selectedOrgId);
  const visible = useVisibleModules();
  const saveTask = useSaveTaskMutation(orgId ?? "");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "/" && !isTyping(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const q = query.trim();
    const go = (href: string) => () => router.push(href);
    const pages: [string, string, boolean][] = [
      ["home", routes.root, true],
      ["financeOverview", routes.finance, true],
      ["budgets", routes.budgets, true],
      ["transactions", routes.transactions, true],
      ["recurring", routes.financeRecurring, true],
      ["tasks", routes.tasks, visible.has("planner")],
      ["calendar", routes.calendar, visible.has("planner")],
      ["dates", routes.dates, visible.has("planner")],
      ["inventory", routes.inventory, visible.has("planner")],
      ["pomodoro", routes.pomodoro, visible.has("focus")],
      ["habits", routes.habits, visible.has("focus")],
      ["notes", routes.notes, visible.has("notes")],
      ["review", routes.review, visible.has("review")],
      ["tools", routes.tools, visible.has("tools")],
      ["notifications", routes.notifications, true],
    ];
    const out: Item[] = [];
    if (q && orgId && visible.has("planner")) {
      out.push({
        key: "add-task",
        group: "actions",
        title: t("addTask", { title: q }),
        icon: Plus,
        run: () =>
          saveTask.mutate(
            { input: { title: q.slice(0, 300) } },
            { onSuccess: () => toast.success(t("taskAdded")), onError: () => toast.error(t("noResults", { q })) },
          ),
      });
    }
    for (const [key, href, show] of pages) {
      const title = tShell(key);
      if (show && (!q || norm(title).includes(norm(q)))) {
        out.push({ key: `page-${key}`, group: "pages", title, icon: CornerDownLeft, run: go(href) });
      }
    }
    if (visible.has("tools")) {
      for (const tool of TOOLS) {
        const title = tTools(`${tool.id}.name`);
        if (q && matchTool(tool, q, `${title} ${tTools(`${tool.id}.desc`)}`)) {
          out.push({ key: `tool-${tool.id}`, group: "tools", title, icon: Wrench, run: go(`/tools/${tool.id}`) });
        }
      }
    }
    return out;
    // saveTask/toast are stable enough for a palette; re-deriving on their identity is pointless
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, visible, orgId, router, t, tShell, tTools]);

  const run = (item?: Item) => {
    if (!item) return;
    close();
    item.run();
  };

  if (!open) return null;
  const q = query.trim();

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={close} aria-hidden />
      <div role="dialog" aria-modal aria-label={t("title")} className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-float animate-fade-in-up">
        <div className="flex items-center gap-2 border-b border-border px-4">
          <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((i) => Math.min(i + 1, Math.max(items.length - 1, 0)));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(items[active]);
              } else if (e.key === "Escape") {
                e.preventDefault();
                close();
              }
            }}
            placeholder={t("placeholder")}
            aria-label={t("placeholder")}
            role="combobox"
            aria-expanded
            aria-controls="user-palette-list"
            className="h-12 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>
        <ul id="user-palette-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {items.map((item, index) => {
            const first = index === 0 || items[index - 1].group !== item.group;
            const Icon = item.icon;
            return (
              <li key={item.key} role="presentation">
                {first ? (
                  <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {t(`groups.${item.group}`)}
                  </p>
                ) : null}
                <div
                  role="option"
                  aria-selected={index === active}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => run(item)}
                  className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm", index === active && "bg-primary/10")}
                >
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="truncate font-medium text-foreground">{item.title}</span>
                </div>
              </li>
            );
          })}
          {q && items.length === 0 ? <li className="px-3 py-6 text-center text-sm text-muted-foreground">{t("noResults", { q })}</li> : null}
        </ul>
        <div className="flex items-center gap-3 border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
          <span>↑↓ {t("hintMove")}</span>
          <span>↵ {t("hintOpen")}</span>
          <span>Esc {t("hintClose")}</span>
        </div>
      </div>
    </div>
  );
}
