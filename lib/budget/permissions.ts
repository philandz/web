import type { BudgetRole } from "@/services/budget-service";

/**
 * Mirrors the entry service: owners and managers delete any transaction,
 * contributors only the ones they recorded, viewers none. `role` is unknown on
 * cross-budget lists; the server still decides there.
 */
export function canDeleteTransaction(
  role: BudgetRole | undefined,
  createdBy: string | undefined,
  userId: string | undefined
): boolean {
  if (role === undefined) return true;
  if (role === "owner" || role === "manager") return true;
  if (role === "contributor") return Boolean(userId) && createdBy === userId;
  return false;
}

/** Viewers only read: no add, edit or delete. */
export function canWriteTransactions(role: BudgetRole | undefined): boolean {
  return role !== "viewer";
}
