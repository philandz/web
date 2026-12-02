"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Search, Wrench } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { matchTool, TOOL_GROUPS, TOOLS } from "@/lib/tools/registry";

/** Tool catalogue (Life OS M5.2). Open to everyone: tools store nothing and need no org data. */
export default function ToolsPage() {
  const t = useTranslations("tools");
  const [q, setQ] = useState("");
  return (
    <div className="space-y-5 animate-fade-in-up">
      <PageHeader title={t("title")} description={t("subtitle")} icon={<Wrench className="h-5 w-5" />} />
      <div className="relative sm:w-72">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="pl-9" />
      </div>
      {TOOL_GROUPS.map((g) => {
        const list = TOOLS.filter((tool) => tool.group === g && matchTool(tool, q, `${t(`items.${tool.id}.name`)} ${t(`items.${tool.id}.desc`)}`));
        if (!list.length) return null;
        return (
          <section key={g} className="space-y-2">
            <h2 className="text-sm font-semibold text-foreground">{t(`groups.${g}`)}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((tool) => {
                const Icon = tool.icon;
                return (
                  <Link
                    key={tool.id}
                    href={`/tools/${tool.id}`}
                    className="surface-panel flex items-start gap-3 rounded-2xl p-4 transition hover:border-primary/40"
                  >
                    <span
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ background: "hsl(var(--module-tools) / 0.15)", color: "hsl(var(--module-tools))" }}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-foreground">{t(`items.${tool.id}.name`)}</span>
                      <span className="block text-xs text-muted-foreground">{t(`items.${tool.id}.desc`)}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
