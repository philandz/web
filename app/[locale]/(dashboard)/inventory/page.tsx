"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Armchair,
  Car,
  FileText,
  MapPin,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Refrigerator,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { ItemDialog } from "@/components/planner/item-dialog";
import { EmptyState } from "@/components/state/empty-state";
import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { useAuthStore } from "@/lib/auth-store";
import { formatDmy, todayYmd } from "@/lib/date/calendar";
import { formatCurrency, useFormatLocale } from "@/lib/format";
import { totals, warrantyState } from "@/lib/planner/items";
import { cn } from "@/lib/utils";
import { useDeleteItemMutation, useItemsQuery } from "@/modules/planner/hooks";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";
import { useOrgModulesQuery } from "@/modules/workspace/hooks";
import { ITEM_CATEGORIES, type InventoryItem, type ItemCategory } from "@/services/planner-service";

const CATEGORY_ICON: Record<ItemCategory, LucideIcon> = {
  electronics: Smartphone,
  appliance: Refrigerator,
  vehicle: Car,
  furniture: Armchair,
  document: FileText,
  other: Package,
};

/** Things the household owns, their warranties and upkeep (Life OS M7.4). */
export default function InventoryPage() {
  const t = useTranslations("planner.inventory");
  const tTasks = useTranslations("planner.tasks");
  const fmtLocale = useFormatLocale();
  const router = useRouter();
  const toast = useToast();
  const tenant = useTenantContext();
  const orgId = tenant.selectedOrgId;
  const me = useAuthStore((s) => s.profile?.id ?? "");
  const manages = tenant.orgRole === "owner" || tenant.orgRole === "admin";
  const today = todayYmd();
  const { data: modules, isLoading: loadingModules } = useOrgModulesQuery(orgId);
  const plannerOn = Boolean(modules?.find((m) => m.key === "planner")?.enabled);

  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"" | ItemCategory>("");
  useEffect(() => {
    const id = window.setTimeout(() => setQuery(q.trim()), 300);
    return () => window.clearTimeout(id);
  }, [q]);
  const { data: items = [], isLoading } = useItemsQuery(orgId, query, category, plannerOn);
  const remove = useDeleteItemMutation();
  const [editing, setEditing] = useState<{ open: boolean; item?: InventoryItem | null }>({ open: false });
  const [deleting, setDeleting] = useState<InventoryItem | null>(null);

  const soon = useMemo(
    () => items.filter((it) => warrantyState(it.warranty_until, today).state === "soon").length,
    [items, today],
  );
  const value = totals(items);

  if (!orgId) return null;
  if (!loadingModules && !plannerOn) {
    return (
      <div className="space-y-5 animate-fade-in-up">
        <PageHeader title={t("title")} description={t("subtitle")} icon={<Package className="h-5 w-5" />} />
        <EmptyState
          title={tTasks("moduleOffTitle")}
          description={tTasks("moduleOffBody")}
          action={<Button onClick={() => router.push(routes.settingsModules)}>{tTasks("moduleOffAction")}</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in-up">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        icon={<Package className="h-5 w-5" />}
        actions={
          <Button onClick={() => setEditing({ open: true })}>
            <Plus className="mr-1 h-4 w-4" />
            {t("add")}
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("search")}
            aria-label={t("search")}
            className="h-9 w-full rounded-xl border border-input bg-background pl-8 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        <div className="flex flex-wrap gap-1">
          {(["", ...ITEM_CATEGORIES] as const).map((c) => (
            <button
              key={c || "all"}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-medium",
                category === c ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
              )}
            >
              {c ? t(`categories.${c}`) : t("all")}
            </button>
          ))}
        </div>
      </div>

      {items.length ? (
        <p className="text-sm text-muted-foreground">
          {t("summary", { count: items.length })}
          {value.length ? ` · ${value.map(([cur, v]) => formatCurrency(v, cur, fmtLocale)).join(" + ")}` : ""}
          {soon ? <span className="text-amber-600 dark:text-amber-400"> · {t("warrantySoonCount", { count: soon })}</span> : null}
        </p>
      ) : null}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      ) : items.length === 0 ? (
        <EmptyState
          title={query || category ? t("noMatch") : t("emptyTitle")}
          description={t("emptyBody")}
          action={<Button onClick={() => setEditing({ open: true })}>{t("add")}</Button>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((it) => {
            const Icon = CATEGORY_ICON[it.category] ?? Package;
            const w = warrantyState(it.warranty_until, today);
            const canEdit = manages || it.created_by === me;
            return (
              <article key={it.id} className="surface-panel flex gap-3 rounded-2xl p-4">
                <span
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: "hsl(var(--module-planner) / 0.15)", color: "hsl(var(--module-planner))" }}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing({ open: true, item: it })}
                      className="min-w-0 flex-1 truncate text-left font-medium text-foreground hover:underline"
                    >
                      {it.name}
                    </button>
                    {it.price > 0 ? (
                      <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                        {formatCurrency(it.price, it.currency, fmtLocale)}
                      </span>
                    ) : null}
                  </div>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span>{t(`categories.${it.category}`)}</span>
                    {it.location ? (
                      <span className="inline-flex items-center gap-0.5">
                        <MapPin className="h-3 w-3" />
                        {it.location}
                      </span>
                    ) : null}
                    {it.purchase_date ? <span>· {t("boughtOn", { date: formatDmy(it.purchase_date) })}</span> : null}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {w.state !== "none" ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
                          w.state === "expired"
                            ? "bg-muted text-muted-foreground"
                            : w.state === "soon"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                        )}
                        title={formatDmy(it.warranty_until)}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        {w.state === "expired" ? t("warrantyExpired") : t("warrantyLeft", { days: w.days })}
                      </span>
                    ) : null}
                    {it.maintenance_due ? (
                      <button
                        type="button"
                        onClick={() => router.push(`${routes.tasks}?focus=${it.maintenance_task_id}`)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium hover:underline",
                          it.maintenance_due < today ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
                        )}
                      >
                        <Wrench className="h-3 w-3" />
                        {t("maintenanceOn", { date: formatDmy(it.maintenance_due) })}
                      </button>
                    ) : null}
                  </div>
                </div>
                {canEdit ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" className="h-7 rounded-lg p-1 text-muted-foreground hover:bg-muted" aria-label={t("actions")}>
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setEditing({ open: true, item: it })}>
                        <Pencil className="mr-2 h-4 w-4" />
                        {t("edit")}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setDeleting(it)} className="text-destructive">
                        <Trash2 className="mr-2 h-4 w-4" />
                        {t("delete")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      <ItemDialog open={editing.open} orgId={orgId} item={editing.item} onClose={() => setEditing({ open: false })} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(v) => !v && setDeleting(null)}
        destructive
        title={t("deleteTitle")}
        description={t("deleteBody", { name: deleting?.name ?? "" })}
        confirmLabel={t("delete")}
        loading={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => setDeleting(null),
            onError: () => toast.error(t("deleteError")),
          })
        }
      />
    </div>
  );
}
