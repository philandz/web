"use client";

import { useTranslations } from "next-intl";
import { Copy } from "lucide-react";

import { useToast } from "@/components/state/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Labelled input used by every tool. */
export function Field({
  label,
  id,
  className,
  ...props
}: { label: string; id: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...props} />
    </div>
  );
}

export function TextArea({
  label,
  id,
  className,
  ...props
}: { label: string; id: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        spellCheck={false}
        className="min-h-[8rem] w-full rounded-xl border border-input bg-background px-3 py-2 font-mono text-xs text-foreground"
        {...props}
      />
    </div>
  );
}

/** A result line: label on the left, value (monospace) on the right, copyable. */
export function Stat({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("text-right font-semibold text-foreground", mono && "font-mono text-xs")}>{value}</span>
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const t = useTranslations("tools.f");
  const toast = useToast();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          toast.success(t("copied"));
        } catch {
          // clipboard blocked: nothing else to do
        }
      }}
    >
      <Copy className="mr-1 h-3.5 w-3.5" />
      {t("copy")}
    </Button>
  );
}

/** Parses "1.234.567", "1,234,567" or "1234567.5" into a number (NaN when empty/invalid). */
export function parseAmount(s: string): number {
  const t = s.trim().replace(/\s/g, "");
  if (!t) return NaN;
  // Both separators: the last one is the decimal mark.
  const lastDot = t.lastIndexOf(".");
  const lastComma = t.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? "." : ",";
    const thou = dec === "." ? "," : ".";
    return Number(t.split(thou).join("").replace(dec, "."));
  }
  // One kind repeated or followed by exactly 3 digits: thousands.
  const sep = lastDot >= 0 ? "." : lastComma >= 0 ? "," : "";
  if (sep && (t.split(sep).length > 2 || /^\d{1,3}$/.test(t.split(sep)[1] ?? "") && t.split(sep)[1].length === 3)) {
    return Number(t.split(sep).join(""));
  }
  return Number(t.replace(",", "."));
}
