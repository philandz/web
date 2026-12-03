"use client";

type MoneyAmountProps = {
  value: number;
  currency?: string;
  size?: "sm" | "md" | "lg" | "xl";
  sign?: "auto" | "positive" | "negative" | "neutral";
  masked?: boolean;
};

const sizeClasses = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-xl font-bold",
  xl: "text-3xl font-bold",
};

const signColorClasses = {
  auto: "", // applied dynamically below
  positive: "text-good",
  negative: "text-bad",
  neutral: "text-foreground",
};

export function MoneyAmount({
  value,
  currency = "VND",
  size = "md",
  sign = "auto",
  masked = false,
}: MoneyAmountProps) {
  const formatted = masked
    ? "•••••"
    : new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency,
        minimumFractionDigits: 0,
      }).format(value);

  let colorClass: string;
  if (sign === "auto") {
    colorClass = value > 0
      ? "text-good"
      : value < 0
        ? "text-bad"
        : "text-foreground";
  } else {
    colorClass = signColorClasses[sign];
  }

  return (
    <span className={`font-num tabular-nums ${sizeClasses[size]} ${colorClass}`}>
      {formatted}
    </span>
  );
}
