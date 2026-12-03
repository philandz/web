"use client";

import { useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Wallet } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { OverviewTab } from "@/components/philand/overview-tab";
import { OrgOverview } from "@/components/philand/org-overview";
import { PeriodLedger } from "@/components/philand/period-ledger";
import { isFeatureEnabled } from "@/lib/features";
import { EmptyState } from "@/components/state/empty-state";
import { acceptsManualEntries } from "@/lib/budget-types";
import { SelectNative } from "@/components/ui/select";
import { useBudgetsQuery } from "@/modules/budget/hooks";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { routes } from "@/constants/routes";

export default function FinanceOverviewPage() {
  const t = useTranslations("dashboard.dashboard");
  const tShell = useTranslations("dashboard.shell");
  const tCommon = useTranslations("common.states");
  const tenant = useTenantContext();
  const router = useRouter();
  const searchParams = useSearchParams();

  const orgId = tenant.selectedOrgId ?? "";
  const { data: pagedBudgets, isLoading } = useBudgetsQuery({ orgId, page: 1, pageSize: 50 });
  const budgets = pagedBudgets?.items ?? [];
  // The overview below is an income/expense ledger: only offer budgets that have one. Funds,
  // debt books and groups have their own tiles above and their own pages.
  const ledgerBudgets = useMemo(() => {
    const ledger = (pagedBudgets?.items ?? []).filter((b) => acceptsManualEntries(b.type));
    return ledger.length > 0 ? ledger : (pagedBudgets?.items ?? []);
  }, [pagedBudgets]);

  const selectedBudgetId = searchParams.get("budget") ?? "";
  const selectedBudget = useMemo(() => {
    if (!ledgerBudgets.length) return null;
    return ledgerBudgets.find((b) => b.id === selectedBudgetId) ?? ledgerBudgets[0];
  }, [ledgerBudgets, selectedBudgetId]);

  const ledgerFirst =
    isFeatureEnabled("uiRefresh") && isFeatureEnabled("periodPlanning") && selectedBudget?.type === "standard";

  // Keep the URL canonical when budgets load.
  useEffect(() => {
    if (!selectedBudget) return;
    if (selectedBudgetId === selectedBudget.id) return;
    router.replace(`${routes.finance}?budget=${encodeURIComponent(selectedBudget.id)}`);
  }, [router, selectedBudget, selectedBudgetId]);

  if (!orgId) {
    return (
      <EmptyState
        title={tShell("noOrganization")}
        description={t("subtitle")}
      />
    );
  }

  return (
    <div className="animate-fade-in-up space-y-5">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        icon={<Wallet className="h-5 w-5" />}
        actions={ledgerBudgets.length > 1 ? (
          <SelectNative
            value={selectedBudget?.id ?? ""}
            onValueChange={(id) => router.replace(`${routes.finance}?budget=${encodeURIComponent(id)}`)}
            className="w-full sm:w-72"
          >
            {ledgerBudgets.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </SelectNative>
        ) : null}
      />

      {!isLoading && budgets.length > 0 && !ledgerFirst ? <OrgOverview budgets={budgets} /> : null}

      {isLoading ? (
        <div className="surface-panel rounded-2xl p-6">
          <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>
        </div>
      ) : selectedBudget && ledgerFirst ? (
        // ADR-0006 (canvas "Tài chính"): the period ledger leads; the month view stays below it.
        <>
          <PeriodLedger
            budgetId={selectedBudget.id}
            currency={selectedBudget.currency}
            onEditPlan={() => router.push(`${routes.budgetDetail(selectedBudget.id)}?tab=plan`)}
          />
          <OrgOverview budgets={budgets} />
          <section aria-labelledby="finance-month" className="space-y-3">
            <h2 id="finance-month" className="text-base font-semibold text-foreground">{t("monthView")}</h2>
            <OverviewTab budget={selectedBudget} />
          </section>
        </>
      ) : selectedBudget ? (
        <OverviewTab budget={selectedBudget} />
      ) : (
        <EmptyState
          scene="welcome"
          title={t("emptyTitle")}
          description={t("emptyBody")}
          action={<Button onClick={() => router.push(`${routes.budgets}?create=1`)}>{t("emptyAction")}</Button>}
        />
      )}
    </div>
  );
}
