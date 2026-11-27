"use client";

import { useLocale, useTranslations } from "next-intl";
import { Building2, Mail, Megaphone, PiggyBank, Plus, ShieldCheck, UserX, Users } from "lucide-react";

import { KpiCard } from "@/components/admin/kpi-card";
import { PageHeader } from "@/components/layout/page-header";
import { StaggerItem } from "@/components/motion/stagger-item";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { routes } from "@/constants/routes";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { useAuthStore } from "@/lib/auth-store";
import {
  useAdminBudgetsQuery,
  useAdminOrgsQuery,
  useAdminUsersQuery,
  useResendConfigQuery,
} from "@/modules/admin/hooks";
import { useAdminBroadcastsQuery } from "@/modules/notification/hooks";

/** Only the row count matters for a KPI, so ask for one row and read the total. */
const COUNT_ONLY = { page: 1, pageSize: 1 } as const;

export default function AdminPage() {
  const t = useTranslations("admin.console");
  const tu = useTranslations("admin.users");
  const locale = useLocale();
  const profile = useAuthStore((state) => state.profile);

  const users = useAdminUsersQuery(COUNT_ONLY);
  const admins = useAdminUsersQuery({ ...COUNT_ONLY, userType: "super_admin" });
  const disabled = useAdminUsersQuery({ ...COUNT_ONLY, status: "disabled" });
  const orgs = useAdminOrgsQuery(COUNT_ONLY);
  const budgets = useAdminBudgetsQuery({ page: 1, pageSize: 1 });
  const recent = useAdminUsersQuery({ page: 1, pageSize: 5, sortBy: "created_at", sortDir: "desc" });
  const resend = useResendConfigQuery();
  const live = useAdminBroadcastsQuery({ status: "published", page: 1, limit: 1 });
  const drafts = useAdminBroadcastsQuery({ status: "draft", page: 1, limit: 1 });

  const disabledCount = disabled.data?.meta.totalRows ?? 0;

  return (
    <div className="space-y-6">
      <StaggerItem delay={0}>
        <PageHeader
          title={t("title")}
          description={t("loggedInAs", { name: profile?.displayName ?? t("role"), email: profile?.email ?? "-" })}
          eyebrow={t("badge")}
          icon={<ShieldCheck className="h-5 w-5" />}
          actions={<Badge className="bg-highlight text-slate-900"><ShieldCheck className="mr-1 h-3.5 w-3.5" /> {t("role")}</Badge>}
        />
      </StaggerItem>

      <StaggerItem delay={40}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <KpiCard label={t("kpiUsers")} value={users.data?.meta.totalRows ?? 0} icon={Users} href={routes.adminUsers} loading={users.isLoading} />
          <KpiCard label={t("kpiOrgs")} value={orgs.data?.meta.totalRows ?? 0} icon={Building2} href={routes.adminOrgs} loading={orgs.isLoading} />
          <KpiCard label={t("kpiBudgets")} value={budgets.data?.total ?? 0} icon={PiggyBank} href={routes.adminBudgets} loading={budgets.isLoading} />
          <KpiCard label={t("kpiAdmins")} value={admins.data?.meta.totalRows ?? 0} icon={ShieldCheck} href={`${routes.adminUsers}?type=super_admin`} loading={admins.isLoading} />
          <KpiCard
            label={t("kpiDisabled")}
            value={disabledCount}
            icon={UserX}
            href={`${routes.adminUsers}?status=disabled`}
            loading={disabled.isLoading}
            tone={disabledCount > 0 ? "warning" : "default"}
            hint={disabledCount > 0 ? t("kpiDisabledHint") : undefined}
          />
        </div>
      </StaggerItem>

      <StaggerItem delay={80}>
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="surface-panel space-y-3 rounded-2xl p-5" aria-labelledby="admin-health">
            <h2 id="admin-health" className="text-sm font-semibold text-foreground">{t("systemHealth")}</h2>
            <Link href={routes.adminSettings} className="flex items-start gap-3 rounded-xl p-2 transition hover:bg-muted/40">
              <Mail className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden />
              <div className="min-w-0 text-sm">
                <p className="text-foreground">{t("emailLabel")}</p>
                <p className={resend.data?.configured ? "text-muted-foreground" : "text-amber-600 dark:text-amber-400"}>
                  {resend.isLoading
                    ? "…"
                    : resend.data?.configured
                      ? t("emailOk", { source: resend.data.source ?? "-" })
                      : t("emailMissing")}
                </p>
              </div>
            </Link>
            <Link href={routes.adminNotifications} className="flex items-start gap-3 rounded-xl p-2 transition hover:bg-muted/40">
              <Megaphone className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden />
              <div className="min-w-0 text-sm">
                <p className="text-foreground">{t("announcementsLabel")}</p>
                <p className="text-muted-foreground">
                  {t("announcementsValue", { live: live.data?.total ?? 0, draft: drafts.data?.total ?? 0 })}
                </p>
              </div>
            </Link>
          </section>

          <section className="surface-panel space-y-3 rounded-2xl p-5" aria-labelledby="admin-quick">
            <h2 id="admin-quick" className="text-sm font-semibold text-foreground">{t("quickActions")}</h2>
            <div className="flex flex-wrap gap-2">
              <Link href={`${routes.adminUsers}?new=1`} className={buttonVariants({ size: "sm", variant: "outline" })}>
                <Plus className="mr-1.5 h-4 w-4" />{t("newUser")}
              </Link>
              <Link href={`${routes.adminOrgs}?new=1`} className={buttonVariants({ size: "sm", variant: "outline" })}>
                <Plus className="mr-1.5 h-4 w-4" />{t("newOrg")}
              </Link>
              <Link href={routes.adminNotifications} className={buttonVariants({ size: "sm", variant: "outline" })}>
                <Megaphone className="mr-1.5 h-4 w-4" />{t("newAnnouncement")}
              </Link>
            </div>
          </section>
        </div>
      </StaggerItem>

      <StaggerItem delay={120}>
        <section className="surface-panel rounded-2xl p-5" aria-labelledby="admin-recent">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="admin-recent" className="text-sm font-semibold text-foreground">{t("recentUsers")}</h2>
            <Link href={routes.adminUsers} className="text-xs text-primary hover:underline">{t("viewAll")}</Link>
          </div>
          {recent.isError ? (
            <p role="alert" className="text-sm text-muted-foreground">{t("loadError")}</p>
          ) : (recent.data?.items ?? []).length === 0 && !recent.isLoading ? (
            <p className="text-sm text-muted-foreground">{t("noUsers")}</p>
          ) : (
            <ul className="divide-y divide-border/40">
              {(recent.data?.items ?? []).map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-foreground">{u.displayName}</span>
                    <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {u.status === "disabled" ? `${tu("statusDisabled")} · ` : ""}
                    {u.createdAt ? formatDate(u.createdAt, locale) : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </StaggerItem>
    </div>
  );
}
