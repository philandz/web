"use client";

import { useState } from "react";
import { Building2, Check, ChevronDown, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAdminOrgQuery, useAdminOrgsQuery } from "@/modules/admin/hooks";
import { cn } from "@/lib/utils";

interface OrgPickerProps {
  /** Selected organization id, "" for all. */
  value: string;
  onChange: (orgId: string) => void;
  className?: string;
}

/** Searchable organization filter; asks the server, so it works past the first 100 organizations. */
export function OrgPicker({ value, onChange, className }: OrgPickerProps) {
  const t = useTranslations("admin.orgPicker");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const list = useAdminOrgsQuery({ q: q || undefined, pageSize: 20, sortBy: "name", sortDir: "asc" });
  const selected = useAdminOrgQuery(value || undefined);
  const items = list.data?.items ?? [];

  function pick(id: string) {
    onChange(id);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex h-10 min-w-[11rem] max-w-[16rem] items-center gap-2 rounded-xl border border-input bg-background px-3 text-sm",
            "hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-ring",
            className,
          )}
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className={cn("min-w-0 flex-1 truncate text-left", !value && "text-muted-foreground")}>
            {value ? (selected.data?.name ?? t("loading")) : t("all")}
          </span>
          {value ? (
            <span
              role="button"
              tabIndex={0}
              aria-label={t("clear")}
              className="rounded p-0.5 text-muted-foreground hover:text-foreground"
              onClick={(e) => {
                e.stopPropagation();
                pick("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  pick("");
                }
              }}
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-2">
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("search")}
          aria-label={t("search")}
          className="mb-2 h-9"
        />
        <ul role="listbox" className="max-h-64 space-y-0.5 overflow-y-auto">
          <li>
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onClick={() => pick("")}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted"
            >
              <span className="flex-1">{t("all")}</span>
              {!value ? <Check className="h-4 w-4 text-primary" /> : null}
            </button>
          </li>
          {items.map((org) => (
            <li key={org.id}>
              <button
                type="button"
                role="option"
                aria-selected={org.id === value}
                onClick={() => pick(org.id)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted"
              >
                <span className="min-w-0 flex-1 truncate">{org.name}</span>
                {org.id === value ? <Check className="h-4 w-4 text-primary" /> : null}
              </button>
            </li>
          ))}
          {!list.isLoading && items.length === 0 ? (
            <li className="px-2 py-3 text-center text-xs text-muted-foreground">{t("noResults")}</li>
          ) : null}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
