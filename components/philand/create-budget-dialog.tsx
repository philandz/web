"use client";

import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AmountInput } from "@/components/ui/amount-input";
import { isFeatureEnabled } from "@/lib/features";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { useCreateBudgetMutation, useTemplatesQuery } from "@/modules/budget/hooks";
import { useToast } from "@/components/state/toast-provider";
import type { BudgetType } from "@/services/budget-service";
import { BUDGET_TYPE_META } from "@/lib/budget-types";
import { coerceCurrency, currencyOptionsFor, WIZARD_TYPES } from "@/lib/budget/create-rules";
import { cn } from "@/lib/utils";
import { useRouter } from "@/i18n/navigation";
import { routes } from "@/constants/routes";

interface CreateBudgetDialogProps {
  open: boolean;
  orgId: string;
  onClose: () => void;
}

export function CreateBudgetDialog({ open, orgId, onClose }: CreateBudgetDialogProps) {
  const t = useTranslations("budget.create");
  const locale = useLocale();
  const toast = useToast();
  const mutation = useCreateBudgetMutation();
  const { data: templates = [] } = useTemplatesQuery();

  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [created, setCreated] = useState<{ id: string; name: string } | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<BudgetType>("standard");
  const [currency, setCurrency] = useState("VND");
  const [templateId, setTemplateId] = useState("");
  const typeTemplates = templates.filter((tpl) => tpl.type === type);
  const [periodStartDay, setPeriodStartDay] = useState("1");
  const [expectedIncome, setExpectedIncome] = useState("");
  const planning = isFeatureEnabled("periodPlanning") && type === "standard";

  function handleClose() {
    setStep(1); setName(""); setType("standard"); setCurrency("VND"); setTemplateId(""); setCreated(null);
    setPeriodStartDay("1"); setExpectedIncome("");
    onClose();
  }

  function pickType(next: BudgetType) {
    setType(next);
    setTemplateId("");
    setCurrency((c) => coerceCurrency(next, c));
    setStep(2);
  }

  /** Radio group keys: arrows move the choice (and focus); Enter, Space or a click goes on. */
  function moveType(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    const to = step ? (WIZARD_TYPES.indexOf(type) + step + WIZARD_TYPES.length) % WIZARD_TYPES.length
      : e.key === "Home" ? 0 : e.key === "End" ? WIZARD_TYPES.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = WIZARD_TYPES[to];
    setType(next);
    e.currentTarget.querySelector<HTMLElement>(`[data-type="${next}"]`)?.focus();
  }

  /** Seeded templates have fixed ids, so their names can be translated; others keep their own. */
  function templateName(tpl: { id: string; name: string }) {
    const key = `templates.${tpl.id.slice(-2)}`;
    return tpl.id.startsWith("00000000-0000-0000-0000-") && t.has(key) ? t(key) : tpl.name;
  }

  function handleTemplateChange(id: string) {
    const previous = templates.find((tpl) => tpl.id === templateId);
    setTemplateId(id);
    const tpl = templates.find((x) => x.id === id);
    // Only fill the name while it is empty or still the previous template's name,
    // never over something the user typed.
    const current = name.trim();
    if (tpl && (!current || (previous && current === templateName(previous)))) {
      setName(templateName(tpl));
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    mutation.mutate(
      {
        orgId,
        name: name.trim(),
        type,
        currency,
        templateId: templateId || undefined,
        locale,
        expectedIncome: planning && Number(expectedIncome) > 0 ? Number(expectedIncome) : undefined,
        periodStartDay: planning && periodStartDay !== "1" ? Number(periodStartDay) : undefined,
      },
      {
        // Stay open on a last step that offers to open the new budget (QA: there was no way to it).
        onSuccess: (b) => { toast.success(t("success")); setCreated({ id: b.id, name: b.name || name.trim() }); setStep(3); },
        onError: () => toast.error(t("error")),
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{step === 1 ? t("pickType") : step === 3 && created ? t("created", { name: created.name }) : t("title")}</DialogTitle>
        </DialogHeader>
        {step === 1 ? (
          <div className="grid gap-2 py-2" role="radiogroup" aria-label={t("type")} onKeyDown={moveType}>
            {WIZARD_TYPES.map((bt) => {
              const meta = BUDGET_TYPE_META[bt];
              return (
                <button
                  key={bt}
                  type="button"
                  role="radio"
                  aria-checked={type === bt}
                  tabIndex={type === bt ? 0 : -1}
                  autoFocus={type === bt}
                  data-type={bt}
                  onClick={() => pickType(bt)}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-muted/50",
                    type === bt ? "border-primary" : "border-border/60",
                  )}
                >
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", meta.iconBg)}>
                    <meta.Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{t(`type${bt[0].toUpperCase()}${bt.slice(1)}`)}</span>
                    <span className="block text-xs text-muted-foreground">{t(`typeDesc.${bt}`)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : step === 3 && created ? (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">{t("createdHint")}</p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>
                {t("done")}
              </Button>
              <Button
                type="button"
                autoFocus
                onClick={() => {
                  const id = created.id;
                  handleClose();
                  router.push(routes.budgetDetail(id));
                }}
              >
                {t("open")}
              </Button>
            </DialogFooter>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="create-budget-name">{t("name")}</Label>
            <Input
              id="create-budget-name"
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("namePlaceholder")}
            />
          </div>

          <div className="space-y-1.5">
            <Label>{t("currency")}</Label>
            <SelectNative value={currency} onValueChange={setCurrency}>
              {currencyOptionsFor(type).map((c) => (
                <option key={c} value={c}>
                  {c === "VND" ? "VND — Vietnamese Dong" : c === "USD" ? "USD — US Dollar" : "EUR — Euro"}
                </option>
              ))}
            </SelectNative>
            {type === "sharing" ? (
              <p className="text-xs text-muted-foreground">{t("sharingCurrencyHint")}</p>
            ) : null}
          </div>

          {typeTemplates.length > 0 ? (
            <div className="space-y-1.5">
              <Label>{t("template")}</Label>
              <SelectNative value={templateId} onValueChange={handleTemplateChange}>
                <option value="">{t("templateNone")}</option>
                {typeTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>{templateName(tpl)}</option>
                ))}
              </SelectNative>
            </div>
          ) : null}

          {planning ? (
            <>
              <div className="space-y-1.5">
                <Label>{t("periodStartDay")}</Label>
                <SelectNative value={periodStartDay} onValueChange={setPeriodStartDay}>
                  {Array.from({ length: 28 }, (_, i) => String(i + 1)).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </SelectNative>
                <p className="text-xs text-muted-foreground">{t("periodStartDayHint")}</p>
              </div>
              {templateId ? (
                <div className="space-y-1.5">
                  <Label>{t("expectedIncome")}</Label>
                  <AmountInput value={expectedIncome} onChange={setExpectedIncome} currency={currency} />
                  <p className="text-xs text-muted-foreground">{t("expectedIncomeHint")}</p>
                </div>
              ) : null}
            </>
          ) : null}

          {mutation.isError ? (
            <p className="text-xs text-destructive">{t("error")}</p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="ghost" className="mr-auto" onClick={() => setStep(1)}>
              <ArrowLeft className="mr-1 h-4 w-4" />
              {t("back")}
            </Button>
            <Button type="button" variant="outline" onClick={handleClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? t("creating") : t("create")}
            </Button>
          </DialogFooter>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
