import { cn } from "@/lib/utils";
import { progressPct, progressStatus, type ProgressStatus } from "@/lib/budget/progress";

const BAR: Record<ProgressStatus, string> = {
  ok: "bg-good",
  warn: "bg-warn",
  over: "bg-bad",
};

type ProgressBarProps = {
  spent: number;
  planned: number;
  className?: string;
  label?: string;
  /** 0–100: how far through the period today is. Draws the pace mark: spend left of it is on pace. */
  pace?: number;
};

/** Spend vs plan bar: green < 80%, amber 80–100%, red over plan; with `pace`, a mark where spend should be today. */
export function ProgressBar({ spent, planned, className, label, pace }: ProgressBarProps) {
  const status = progressStatus(spent, planned);
  const bar = (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progressPct(spent, planned))}
      data-status={status}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", pace === undefined && className)}
    >
      <div
        className={cn("h-full rounded-full transition-all", BAR[status])}
        style={{ width: `${progressPct(spent, planned)}%` }}
      />
    </div>
  );
  if (pace === undefined) return bar;
  return (
    <div className={cn("relative", className)}>
      {bar}
      <span
        aria-hidden="true"
        data-testid="pace-mark"
        className="absolute -bottom-1 -top-1 w-0.5 rounded-full bg-mark"
        style={{ left: `calc(${Math.max(0, Math.min(100, pace))}% - 1px)` }}
      />
    </div>
  );
}
