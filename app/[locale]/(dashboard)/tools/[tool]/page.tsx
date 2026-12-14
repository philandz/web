"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/state/empty-state";
import { Link } from "@/i18n/navigation";
import { findTool } from "@/lib/tools/registry";

const loading = () => <p className="text-sm text-muted-foreground">…</p>;
const finance = () => import("@/components/tools/finance-tools");
const time = () => import("@/components/tools/time-tools");
const dev = () => import("@/components/tools/dev-tools");

// One chunk per group, loaded when a tool of that group is opened.
const COMPONENTS: Record<string, React.ComponentType<{ locale: string }>> = {
  loan: dynamic(() => finance().then((m) => m.LoanTool), { loading }),
  compound: dynamic(() => finance().then((m) => m.CompoundTool), { loading }),
  savings: dynamic(() => finance().then((m) => m.SavingsTool), { loading }),
  fx: dynamic(() => finance().then((m) => m.FxTool), { loading }),
  lunar: dynamic(() => time().then((m) => m.LunarTool), { loading }),
  dates: dynamic(() => time().then((m) => m.DatesTool), { loading }),
  json: dynamic(() => dev().then((m) => m.JsonTool), { loading }),
  encode: dynamic(() => dev().then((m) => m.EncodeTool), { loading }),
  jwt: dynamic(() => dev().then((m) => m.JwtTool), { loading }),
  uuid: dynamic(() => dev().then((m) => m.UuidTool), { loading }),
  timestamp: dynamic(() => dev().then((m) => m.TimestampTool), { loading }),
  hash: dynamic(() => dev().then((m) => m.HashTool), { loading }),
  cidr: dynamic(() => dev().then((m) => m.CidrTool), { loading }),
  cron: dynamic(() => dev().then((m) => m.CronTool), { loading }),
};

export default function ToolPage() {
  const t = useTranslations("tools");
  const locale = useLocale();
  const { tool: id } = useParams<{ tool: string }>();
  const tool = findTool(id);
  const Component = tool ? COMPONENTS[tool.id] : undefined;
  if (!tool || !Component) return <EmptyState title={t("title")} description={t("subtitle")} />;
  const Icon = tool.icon;
  return (
    <div className="space-y-5 animate-fade-in-up">
      <Link href="/tools" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        {t("back")}
      </Link>
      <PageHeader title={t(`items.${tool.id}.name`)} description={t(`items.${tool.id}.desc`)} icon={<Icon className="h-5 w-5" />} />
      <section className="surface-panel max-w-3xl rounded-2xl p-5">
        <Component locale={locale} />
      </section>
    </div>
  );
}
