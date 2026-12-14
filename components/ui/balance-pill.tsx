"use client";

import { MoneyAmount } from "@/components/ui/money-amount";

type BalancePillProps = {
  value: number;
  size?: "sm" | "md";
};

const sizeClasses = {
  sm: "text-xs px-1.5 py-0.5",
  md: "text-sm px-2 py-1",
};

export function BalancePill({ value, size = "md" }: BalancePillProps) {
  const isPositive = value > 0;
  const isNegative = value < 0;

  const pillClass = isPositive
    ? "bg-good/10 text-good"
    : isNegative
      ? "bg-bad/10 text-bad"
      : "bg-muted text-muted-foreground";

  const formattedValue = new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    minimumFractionDigits: 0,
  }).format(Math.abs(value));

  const sign = isPositive ? "+" : isNegative ? "−" : "";

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full font-medium ${pillClass} ${sizeClasses[size]}`}
    >
      {sign && <span>{sign}</span>}
      <span className="tabular-nums">{formattedValue}</span>
    </span>
  );
}
