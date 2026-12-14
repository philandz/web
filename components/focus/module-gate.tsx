"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import { EmptyState } from "@/components/state/empty-state";
import { Button } from "@/components/ui/button";
import { routes } from "@/constants/routes";
import { useRouter } from "@/i18n/navigation";
import { useTenantContext } from "@/modules/tenant/use-tenant-context";
import { useOrgModulesQuery } from "@/modules/workspace/hooks";

/** Renders the page body only when an org is selected and the module is on (texts from `ns`). */
export function ModuleGate({
  children,
  moduleKey = "focus",
  ns = "focus",
}: {
  children: (orgId: string) => ReactNode;
  moduleKey?: "focus" | "notes";
  ns?: "focus" | "notes";
}) {
  const t = useTranslations(ns);
  const tShell = useTranslations("dashboard.shell");
  const router = useRouter();
  const orgId = useTenantContext().selectedOrgId;
  const { data: modules, isLoading } = useOrgModulesQuery(orgId);
  const on = Boolean(modules?.find((m) => m.key === moduleKey)?.enabled);

  if (!orgId) return <EmptyState title={tShell("noOrganization")} description={t("moduleOffBody")} />;
  if (isLoading) return <p className="text-sm text-muted-foreground">{t("loading")}</p>;
  if (!on) {
    return (
      <EmptyState
        title={t("moduleOffTitle")}
        description={t("moduleOffBody")}
        action={<Button onClick={() => router.push(routes.settingsModules)}>{t("moduleOffAction")}</Button>}
      />
    );
  }
  return <>{children(orgId)}</>;
}
