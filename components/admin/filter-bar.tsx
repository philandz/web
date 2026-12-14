"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  delayMs?: number;
  className?: string;
}

/** Search box that reports a change after the admin stops typing, so each key is not a request. */
export function SearchInput({ value, onChange, placeholder, delayMs = 300, className }: SearchInputProps) {
  const t = useTranslations("admin.table");
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Follow outside changes (clear filters, back button).
  useEffect(() => {
    setText(value);
  }, [value]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function handle(next: string) {
    setText(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange(next.trim()), delayMs);
  }

  function clear() {
    if (timer.current) clearTimeout(timer.current);
    setText("");
    onChange("");
  }

  return (
    <div className={cn("relative min-w-[200px] flex-1", className)}>
      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
      <Input
        value={text}
        onChange={(e) => handle(e.target.value)}
        className="pl-9 pr-8"
        placeholder={placeholder ?? t("search")}
        aria-label={placeholder ?? t("search")}
        type="search"
      />
      {text ? (
        <button
          type="button"
          onClick={clear}
          className="absolute right-2 top-2 rounded p-0.5 text-muted-foreground hover:text-foreground"
          aria-label={t("clearFilters")}
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

interface FilterBarProps {
  children: ReactNode;
  hasFilters: boolean;
  onClear: () => void;
  className?: string;
}

/** Row that holds a SearchInput and filter selects, plus a link that resets them all. */
export function FilterBar({ children, hasFilters, onClear, className }: FilterBarProps) {
  const t = useTranslations("admin.table");
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)} role="search">
      {children}
      {hasFilters ? (
        <button type="button" onClick={onClear} className="text-xs text-muted-foreground underline hover:text-foreground">
          {t("clearFilters")}
        </button>
      ) : null}
    </div>
  );
}
