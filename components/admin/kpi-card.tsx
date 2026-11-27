import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  hint?: ReactNode;
  href?: string;
  loading?: boolean;
  /** Colours the value when something needs attention. */
  tone?: "default" | "warning" | "danger";
  className?: string;
}

const TONES = {
  default: "text-foreground",
  warning: "text-amber-600 dark:text-amber-400",
  danger: "text-destructive",
} as const;

/** One platform number with a caption; a link when it has a screen to go to. */
export function KpiCard({ label, value, icon: Icon, hint, href, loading, tone = "default", className }: KpiCardProps) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
      </div>
      {loading ? (
        <Skeleton className="mt-2 h-8 w-16" />
      ) : (
        <p className={cn("mt-1 text-3xl font-semibold tabular-nums tracking-tight", TONES[tone])}>{value}</p>
      )}
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </>
  );
  const classes = cn("surface-panel block rounded-2xl p-4", href && "transition hover:bg-muted/40", className);
  return href ? (
    <Link href={href} className={classes}>{body}</Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}
