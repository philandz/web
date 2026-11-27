"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

/** Small icon button that copies a value (an id, a request id) to the clipboard. */
export function CopyButton({ value, className, label }: { value: string; className?: string; label?: string }) {
  const t = useTranslations("admin.audit");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copy(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard can be blocked (insecure origin); nothing useful to show.
    }
  }

  const text = copied ? t("copied") : label ?? t("copy");
  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
      aria-label={text}
      title={text}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
    </button>
  );
}

/** Monospace id with a copy button; the id is shortened on screen but copied in full. */
export function IdWithCopy({ id, short = false }: { id: string; short?: boolean }) {
  if (!id) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <code className="truncate text-xs" title={id}>
        {short && id.length > 12 ? `${id.slice(0, 8)}…` : id}
      </code>
      <CopyButton value={id} />
    </span>
  );
}
