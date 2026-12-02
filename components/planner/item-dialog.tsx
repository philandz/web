"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { useToast } from "@/components/state/toast-provider";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { MAINTENANCE_RULES } from "@/lib/planner/items";
import { useSaveItemMutation } from "@/modules/planner/hooks";
import { ITEM_CATEGORIES, type InventoryItem, type ItemCategory, type ItemInput } from "@/services/planner-service";

const EMPTY: ItemInput = {
  name: "",
  category: "appliance",
  location: "",
  purchase_date: "",
  price: 0,
  currency: "VND",
  warranty_until: "",
  maintenance_repeat: "",
  maintenance_start: "",
  budget_id: "",
  entry_id: "",
  note: "",
};

/** Add or edit an inventory item; warranty and maintenance become a date and a task. */
export function ItemDialog({
  open,
  orgId,
  item,
  onClose,
}: {
  open: boolean;
  orgId: string;
  item?: InventoryItem | null;
  onClose: () => void;
}) {
  const t = useTranslations("planner.inventory");
  const toast = useToast();
  const save = useSaveItemMutation(orgId);
  const [f, setF] = useState<ItemInput>(EMPTY);
  const [price, setPrice] = useState("");

  useEffect(() => {
    if (!open) return;
    const base: ItemInput = item
      ? {
          name: item.name,
          category: item.category,
          location: item.location,
          purchase_date: item.purchase_date,
          price: item.price,
          currency: item.currency || "VND",
          warranty_until: item.warranty_until,
          maintenance_repeat: item.maintenance_repeat,
          maintenance_start: "",
          budget_id: item.budget_id,
          entry_id: item.entry_id,
          note: item.note,
        }
      : EMPTY;
    setF(base);
    setPrice(base.price ? String(base.price) : "");
  }, [open, item]);

  const set = (p: Partial<ItemInput>) => setF((x) => ({ ...x, ...p }));
  const ruleKnown = (MAINTENANCE_RULES as readonly string[]).includes(f.maintenance_repeat);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return;
    save.mutate(
      { id: item?.id, input: { ...f, name: f.name.trim(), price: Number(price) || 0 } },
      {
        onSuccess: () => {
          toast.success(t("saved"));
          onClose();
        },
        onError: () => toast.error(t("saveError")),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? t("editTitle") : t("createTitle")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 py-1">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
            <div className="space-y-1.5">
              <Label htmlFor="item-name">{t("name")}</Label>
              <Input id="item-name" value={f.name} maxLength={200} onChange={(e) => set({ name: e.target.value })} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-category">{t("category")}</Label>
              <SelectNative value={f.category} onValueChange={(v) => set({ category: v as ItemCategory })} aria-label={t("category")}>
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t(`categories.${c}`)}
                  </option>
                ))}
              </SelectNative>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-location">{t("location")}</Label>
              <Input id="item-location" value={f.location} maxLength={120} placeholder={t("locationPlaceholder")} onChange={(e) => set({ location: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-bought">{t("purchaseDate")}</Label>
              <DatePicker id="item-bought" value={f.purchase_date} onChange={(v) => set({ purchase_date: v })} min="1950-01-01" max="2199-12-31" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
            <div className="space-y-1.5">
              <Label htmlFor="item-price">{t("price")}</Label>
              <AmountInput id="item-price" variant="field" value={price} onChange={setPrice} currency={f.currency === "VND" ? "₫" : f.currency} autoFocus={false} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-currency">{t("currency")}</Label>
              <Input id="item-currency" value={f.currency} maxLength={3} onChange={(e) => set({ currency: e.target.value.toUpperCase() })} />
            </div>
          </div>

          <div className="space-y-1.5 rounded-xl border border-border p-3">
            <Label htmlFor="item-warranty">{t("warrantyUntil")}</Label>
            <DatePicker id="item-warranty" value={f.warranty_until} onChange={(v) => set({ warranty_until: v })} min="1950-01-01" max="2199-12-31" />
            <p className="text-xs text-muted-foreground">{t("warrantyHint")}</p>
          </div>

          <div className="space-y-2 rounded-xl border border-border p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="item-maint">{t("maintenance")}</Label>
                <SelectNative value={f.maintenance_repeat} onValueChange={(v) => set({ maintenance_repeat: v })} aria-label={t("maintenance")}>
                  {MAINTENANCE_RULES.map((r) => (
                    <option key={r} value={r}>
                      {t(`rules.${r ? r.replace(/[=;]/g, "_") : "none"}`)}
                    </option>
                  ))}
                  {!ruleKnown ? <option value={f.maintenance_repeat}>{f.maintenance_repeat}</option> : null}
                </SelectNative>
              </div>
              {f.maintenance_repeat ? (
                <div className="space-y-1.5">
                  <Label htmlFor="item-maint-start">{item?.maintenance_due ? t("nextMaintenance") : t("firstMaintenance")}</Label>
                  <DatePicker
                    id="item-maint-start"
                    value={f.maintenance_start || item?.maintenance_due || ""}
                    onChange={(v) => set({ maintenance_start: v })}
                    min="2000-01-01"
                    max="2199-12-31"
                  />
                </div>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">{t("maintenanceHint")}</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-note">{t("note")}</Label>
            <textarea
              id="item-note"
              rows={2}
              maxLength={2000}
              value={f.note}
              placeholder={t("notePlaceholder")}
              onChange={(e) => set({ note: e.target.value })}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!f.name.trim() || save.isPending}>
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
