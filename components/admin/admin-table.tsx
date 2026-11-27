"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { useTranslations } from "next-intl";

import { Pagination, SortButton } from "@/components/philand/data-table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { SortDir } from "@/hooks/use-table-state";
import { cn } from "@/lib/utils";

export interface AdminColumn<T> {
  key: string;
  header: ReactNode;
  /** Server-side sort key; the header becomes a sort button when set. */
  sortKey?: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

export interface AdminTableMeta {
  page: number;
  pageSize: number;
  totalPages: number;
  totalRows: number;
}

interface AdminTableProps<T> {
  columns: AdminColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  emptyMessage?: ReactNode;
  sort?: { key: string; dir: SortDir };
  onSort?: (sortKey: string) => void;
  meta?: AdminTableMeta;
  onPage?: (page: number) => void;
  onPageSize?: (size: number) => void;
  onRowClick?: (row: T) => void;
  /** Rendered in a trailing cell; clicks inside do not trigger onRowClick. */
  rowActions?: (row: T) => ReactNode;
  className?: string;
}

function onActivate(handler: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handler();
    }
  };
}

/**
 * One list view for every admin screen: sortable headers, skeleton / empty / error states,
 * pagination, a clickable row and an actions slot. Below `md` each row becomes a card so
 * nothing needs sideways scrolling on a phone.
 */
export function AdminTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  error = false,
  onRetry,
  emptyMessage,
  sort,
  onSort,
  meta,
  onPage,
  onPageSize,
  onRowClick,
  rowActions,
  className,
}: AdminTableProps<T>) {
  const t = useTranslations("admin.table");

  if (loading && rows.length === 0) {
    return (
      <div className={cn("surface-panel space-y-2 rounded-2xl p-4", className)} role="status" aria-label={t("search")}>
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-11 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (error && rows.length === 0) {
    return (
      <div className={cn("surface-panel flex flex-col items-center gap-3 rounded-2xl px-4 py-10 text-center", className)} role="alert">
        <p className="text-sm text-muted-foreground">{t("loadError")}</p>
        {onRetry ? (
          <Button size="sm" variant="outline" onClick={onRetry}>{t("retry")}</Button>
        ) : null}
      </div>
    );
  }

  const [titleColumn, ...restColumns] = columns;

  return (
    <div className={cn("surface-panel overflow-hidden rounded-2xl", className)} aria-busy={loading}>
      {/* Phones: one card per row */}
      <ul className="divide-y divide-border/40 md:hidden">
        {rows.map((row) => {
          const open = onRowClick ? () => onRowClick(row) : undefined;
          return (
            <li
              key={rowKey(row)}
              className={cn("space-y-2 px-4 py-3", open && "cursor-pointer active:bg-muted/50")}
              onClick={open}
              onKeyDown={open ? onActivate(open) : undefined}
              tabIndex={open ? 0 : undefined}
              role={open ? "button" : undefined}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 font-medium text-foreground">{titleColumn?.cell(row)}</div>
                {rowActions ? <div onClick={(e) => e.stopPropagation()}>{rowActions(row)}</div> : null}
              </div>
              <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 text-xs">
                {restColumns.map((c) => (
                  <div key={c.key} className="contents">
                    <dt className="text-muted-foreground">{c.header}</dt>
                    <dd className="min-w-0 truncate text-foreground">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
        {rows.length === 0 ? (
          <li className="px-4 py-10 text-center text-sm text-muted-foreground">{emptyMessage ?? t("empty")}</li>
        ) : null}
      </ul>

      {/* Desktop: real table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/60 text-left">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn("px-4 py-3", c.className)}
                  aria-sort={c.sortKey && sort?.key === c.sortKey ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                >
                  {c.sortKey && onSort ? (
                    <SortButton
                      label={String(c.header)}
                      active={sort?.key === c.sortKey}
                      dir={sort?.dir ?? "asc"}
                      onClick={() => onSort(c.sortKey as string)}
                    />
                  ) : (
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{c.header}</span>
                  )}
                </th>
              ))}
              {rowActions ? <th scope="col" className="w-10 px-4 py-3"><span className="sr-only">{t("actions")}</span></th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {rows.map((row) => {
              const open = onRowClick ? () => onRowClick(row) : undefined;
              return (
                <tr
                  key={rowKey(row)}
                  className={cn("group transition-colors hover:bg-muted/40", open && "cursor-pointer")}
                  onClick={open}
                  onKeyDown={open ? onActivate(open) : undefined}
                  tabIndex={open ? 0 : undefined}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cn("px-4 py-3", c.className)}>{c.cell(row)}</td>
                  ))}
                  {rowActions ? (
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      {rowActions(row)}
                    </td>
                  ) : null}
                </tr>
              );
            })}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (rowActions ? 1 : 0)} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  {emptyMessage ?? t("empty")}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {meta && onPage && onPageSize ? (
        <div className="border-t border-border/40 px-4 pb-3">
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            totalRows={meta.totalRows}
            pageSize={meta.pageSize}
            onPage={onPage}
            onPageSize={onPageSize}
          />
        </div>
      ) : null}
    </div>
  );
}
