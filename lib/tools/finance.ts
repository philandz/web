/** Money calculators for /tools (Life OS M5.3). Plain numbers, no rounding until display. */

export interface ScheduleRow {
  n: number;
  payment: number;
  principal: number;
  interest: number;
  balance: number;
}

export interface Schedule {
  rows: ScheduleRow[];
  totalPayment: number;
  totalInterest: number;
}

/**
 * Loan schedule, monthly. `annuity`: equal payments. `equal_principal` (dư nợ giảm dần, common in
 * Vietnamese banks): equal principal, interest on the remaining balance.
 */
export function loanSchedule(
  principal: number,
  annualRatePct: number,
  months: number,
  method: "annuity" | "equal_principal",
): Schedule {
  const rows: ScheduleRow[] = [];
  if (!(principal > 0) || !(months >= 1) || annualRatePct < 0) return { rows, totalPayment: 0, totalInterest: 0 };
  const r = annualRatePct / 100 / 12;
  const n = Math.floor(months);
  let balance = principal;
  const annuity = r === 0 ? principal / n : (principal * r) / (1 - Math.pow(1 + r, -n));
  for (let i = 1; i <= n; i++) {
    const interest = balance * r;
    let princ = method === "annuity" ? annuity - interest : principal / n;
    if (i === n) princ = balance;
    balance = Math.max(0, balance - princ);
    rows.push({ n: i, payment: princ + interest, principal: princ, interest, balance });
  }
  const totalPayment = rows.reduce((s, x) => s + x.payment, 0);
  return { rows, totalPayment, totalInterest: totalPayment - principal };
}

export interface CompoundResult {
  final: number;
  contributed: number;
  interest: number;
  byYear: { year: number; balance: number; contributed: number }[];
}

/** Monthly compounding with a monthly contribution added at the end of each month. */
export function compound(initial: number, monthly: number, annualRatePct: number, years: number): CompoundResult {
  const r = annualRatePct / 100 / 12;
  let balance = Math.max(0, initial);
  let contributed = balance;
  const byYear: CompoundResult["byYear"] = [];
  const months = Math.max(0, Math.floor(years * 12));
  for (let m = 1; m <= months; m++) {
    balance = balance * (1 + r) + monthly;
    contributed += monthly;
    if (m % 12 === 0) byYear.push({ year: m / 12, balance, contributed });
  }
  return { final: balance, contributed, interest: balance - contributed, byYear };
}

/** Monthly saving needed to reach `target` in `months` from `current`, with monthly interest. */
export function monthlyForGoal(target: number, current: number, annualRatePct: number, months: number): number {
  const n = Math.max(1, Math.floor(months));
  const r = annualRatePct / 100 / 12;
  const grown = current * Math.pow(1 + r, n);
  const missing = target - grown;
  if (missing <= 0) return 0;
  return r === 0 ? missing / n : (missing * r) / (Math.pow(1 + r, n) - 1);
}
