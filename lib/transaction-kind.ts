import type { TransactionKind } from "@/services/transaction-service";

export function isTransferKind(k: TransactionKind): k is "transfer_out" | "transfer_in" {
  return k === "transfer_out" || k === "transfer_in";
}

/** Money coming into (+) or leaving (−) the budget this entry belongs to. */
export function isInflow(k: TransactionKind): boolean {
  return k === "income" || k === "transfer_in";
}

export function amountSign(k: TransactionKind): "+" | "−" {
  return isInflow(k) ? "+" : "−";
}

/** Transfers use a neutral colour: they move money, they are not earnings or spending. */
export function amountToneClass(k: TransactionKind): string {
  if (isTransferKind(k)) return "text-info";
  return k === "income" ? "text-good" : "text-bad";
}

export function iconToneClass(k: TransactionKind): string {
  if (isTransferKind(k)) return "bg-info/10 text-info";
  return k === "income"
    ? "bg-good/10 text-good"
    : "bg-bad/10 text-bad";
}

/**
 * Splits a date-sorted list into runs of the same day, each with its net amount
 * (inflows minus outflows). Order is kept, so a list sorted newest first stays that way.
 */
export function groupByDay<T extends { date: string; type: TransactionKind; amount: number }>(
  rows: T[],
): { date: string; rows: T[]; net: number }[] {
  const out: { date: string; rows: T[]; net: number }[] = [];
  for (const r of rows) {
    const day = r.date.slice(0, 10);
    let g = out.at(-1);
    if (!g || g.date !== day) {
      g = { date: day, rows: [], net: 0 };
      out.push(g);
    }
    g.rows.push(r);
    g.net += isInflow(r.type) ? r.amount : -r.amount;
  }
  return out;
}
