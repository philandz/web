"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Building2, CornerDownLeft, Search, User, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";

import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { visibleAdminNav } from "@/lib/admin/nav";
import { isFeatureEnabled } from "@/lib/features";
import { cn } from "@/lib/utils";
import { adminSupportService, type SearchResults } from "@/services/admin-support-service";

interface Item {
  key: string;
  group: "pages" | "users" | "organizations" | "budgets";
  title: string;
  subtitle?: string;
  href: string;
}

const EMPTY: SearchResults = { users: [], organizations: [], budgets: [] };

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

/**
 * Console-wide search (Ctrl/⌘+K or "/"): jump to a page, or find a user by name, e-mail or id,
 * an organization or a budget. Arrow keys move, Enter opens, Esc closes.
 */
export function CommandPalette() {
  const t = useTranslations("admin.palette");
  const tNav = useTranslations("admin.nav");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setResults(EMPTY);
    setActive(0);
  }, []);

  // Global shortcuts.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "/" && !open && !isTyping(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  // Debounced server search; stale requests are aborted.
  useEffect(() => {
    const q = query.trim();
    setFailed(false);
    if (q.length < 2) {
      setResults(EMPTY);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      adminSupportService
        .search(q, controller.signal)
        .then((r) => {
          setResults(r);
          setActive(0);
        })
        .catch((err: unknown) => {
          if ((err as { name?: string })?.name !== "AbortError") setFailed(true);
        })
        .finally(() => setLoading(false));
    }, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase();
    const pages: Item[] = visibleAdminNav(isFeatureEnabled)
      .flatMap((g) => g.items)
      .map((i) => ({ key: `page-${i.key}`, group: "pages" as const, title: tNav(`items.${i.key}`), href: i.href }))
      .filter((p) => !q || p.title.toLowerCase().includes(q));
    return [
      ...pages,
      ...results.users.map((u) => ({
        key: `u-${u.id}`,
        group: "users" as const,
        title: u.title,
        subtitle: u.subtitle,
        href: `${routes.adminUsers}?user=${u.id}`,
      })),
      ...results.organizations.map((o) => ({
        key: `o-${o.id}`,
        group: "organizations" as const,
        title: o.title,
        href: routes.adminOrgDetail(o.id),
      })),
      ...results.budgets.map((b) => ({
        key: `b-${b.id}`,
        group: "budgets" as const,
        title: b.title,
        href: routes.adminBudgetDetail(b.id),
      })),
    ];
  }, [query, results, tNav]);

  const go = useCallback(
    (item: Item | undefined) => {
      if (!item) return;
      close();
      router.push(item.href);
    },
    [close, router],
  );

  function onInputKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, Math.max(items.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(items[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const icon = (group: Item["group"]) =>
    group === "users" ? User : group === "organizations" ? Building2 : group === "budgets" ? Wallet : CornerDownLeft;

  const q = query.trim();
  const noHits = q.length >= 2 && !loading && !failed && results.users.length + results.organizations.length + results.budgets.length === 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 w-full items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-80"
        aria-haspopup="dialog"
      >
        <Search className="h-4 w-4" aria-hidden />
        <span className="flex-1 truncate text-left">{t("trigger")}</span>
        <kbd className="hidden rounded border border-border bg-muted px-1.5 font-mono text-[10px] sm:inline">⌘K</kbd>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={close} aria-hidden />
          <div role="dialog" aria-modal aria-label={t("title")} className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-float animate-fade-in-up">
            <div className="flex items-center gap-2 border-b border-border px-4">
              <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onInputKey}
                placeholder={t("placeholder")}
                aria-label={t("placeholder")}
                role="combobox"
                aria-expanded
                aria-controls="admin-palette-list"
                aria-activedescendant={items[active] ? `palette-${items[active].key}` : undefined}
                className="h-12 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
              {loading ? <span className="text-xs text-muted-foreground">{t("searching")}</span> : null}
            </div>
            <ul id="admin-palette-list" ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
              {items.map((item, index) => {
                const Icon = icon(item.group);
                const first = index === 0 || items[index - 1].group !== item.group;
                return (
                  <li key={item.key} role="presentation">
                    {first ? (
                      <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t(`groups.${item.group}`)}</p>
                    ) : null}
                    <div
                      id={`palette-${item.key}`}
                      role="option"
                      aria-selected={index === active}
                      data-index={index}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => go(item)}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm",
                        index === active ? "bg-primary/10 text-foreground" : "text-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{item.title}</span>
                        {item.subtitle ? <span className="block truncate text-xs text-muted-foreground">{item.subtitle}</span> : null}
                      </span>
                    </div>
                  </li>
                );
              })}
              {noHits ? <li className="px-3 py-6 text-center text-sm text-muted-foreground">{t("noResults", { q })}</li> : null}
              {failed ? <li className="px-3 py-6 text-center text-sm text-destructive">{t("failed")}</li> : null}
            </ul>
            <div className="flex items-center gap-3 border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
              <span>↑↓ {t("hintMove")}</span>
              <span>↵ {t("hintOpen")}</span>
              <span>Esc {t("hintClose")}</span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
