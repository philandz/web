"use client";

import { LayoutGrid } from "lucide-react";
import { useTranslations } from "next-intl";

import { PageHeader } from "@/components/layout/page-header";
import { ModuleSettings } from "@/components/settings/module-settings";
import { EmptyState } from "@/components/state/empty-state";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";

export default function ModuleSettingsPage() {
  const t = useTranslations("dashboard.settings.modules");
  const tShell = useTranslations("dashboard.shell");
  const tenant = useTenantContext();

  return (
    <section className="space-y-5 animate-fade-in-up">
      <PageHeader title={t("title")} description={t("subtitle")} icon={<LayoutGrid className="h-5 w-5" />} />
      {tenant.selectedOrgId ? <ModuleSettings /> : <EmptyState title={tShell("noOrganization")} description={t("subtitle")} />}
    </section>
  );
}
