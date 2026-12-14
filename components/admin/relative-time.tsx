"use client";

import { useLocale } from "next-intl";

import { formatDateTime, formatRelativeTime } from "@/lib/format";

/** "3 hours ago", with the full local date and time on hover and for screen readers. */
export function RelativeTime({ value, fallback = "—", className }: { value: number; fallback?: string; className?: string }) {
  const locale = useLocale();
  if (!value) return <span className={className}>{fallback}</span>;
  const ms = value < 1e12 ? value * 1000 : value;
  const absolute = formatDateTime(ms, locale);
  return (
    <time dateTime={new Date(ms).toISOString()} title={absolute} className={className}>
      {formatRelativeTime(ms, locale)}
    </time>
  );
}
