"use client";

import { useState } from "react";
import { Check, ChevronDown, User } from "lucide-react";
import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAdminUserQuery, useAdminUsersQuery } from "@/modules/admin/hooks";
import { cn } from "@/lib/utils";

interface UserPickerProps {
  value: string;
  onChange: (userId: string) => void;
  className?: string;
}

/** Searchable user chooser backed by the server, so it is not limited to the first page of users. */
export function UserPicker({ value, onChange, className }: UserPickerProps) {
  const t = useTranslations("admin.orgs");
  const tp = useTranslations("admin.orgPicker");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const list = useAdminUsersQuery({ q: q || undefined, pageSize: 20, sortBy: "display_name", sortDir: "asc" });
  const selected = useAdminUserQuery(value || undefined);
  const items = list.data?.items ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex h-10 w-full items-center gap-2 rounded-xl border border-input bg-background px-3 text-sm",
            "hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-ring",
            className,
          )}
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          <User className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className={cn("min-w-0 flex-1 truncate text-left", !value && "text-muted-foreground")}>
            {value ? (selected.data ? `${selected.data.displayName} · ${selected.data.email}` : tp("loading")) : t("ownerPickerPlaceholder")}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-2">
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("ownerPickerPlaceholder")}
          aria-label={t("ownerPickerPlaceholder")}
          className="mb-2 h-9"
        />
        <ul role="listbox" className="max-h-64 space-y-0.5 overflow-y-auto">
          {items.map((u) => (
            <li key={u.id}>
              <button
                type="button"
                role="option"
                aria-selected={u.id === value}
                onClick={() => {
                  onChange(u.id);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{u.displayName}</span>
                  <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                </span>
                {u.id === value ? <Check className="h-4 w-4 text-primary" /> : null}
              </button>
            </li>
          ))}
          {!list.isLoading && items.length === 0 ? (
            <li className="px-2 py-3 text-center text-xs text-muted-foreground">{t("ownerPickerEmpty")}</li>
          ) : null}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
