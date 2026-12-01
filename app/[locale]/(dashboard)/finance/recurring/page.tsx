"use client";

import { useTranslations } from "next-intl";
import { Repeat } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { RecurringList } from "@/components/philand/recurring-list";
import { acceptsManualEntries } from "@/lib/budget-types";
import { useBudgetsQuery } from "@/modules/budget/hooks";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";

export default function RecurringPage() {
  const t = useTranslations("budget.recurring");
  const tenant = useTenantContext();
  const { data: paged } = useBudgetsQuery({ orgId: tenant.selectedOrgId ?? "" });
  // Recurring entries live in budgets that take manual entries (standard ledgers).
  const budgets = (paged?.items ?? [])
    .filter((b) => acceptsManualEntries(b.type))
    .map((b) => ({ id: b.id, name: b.name, currency: b.currency }));

  return (
    <div className="space-y-5 animate-fade-in-up">
      <PageHeader title={t("title")} description={t("subtitle")} icon={<Repeat className="h-5 w-5" />} />
      <RecurringList budgets={budgets} />
    </div>
  );
}
