import { describe, expect, it } from "vitest";

import { canDeleteTransaction, canEditTransaction, canWriteTransactions } from "./permissions";

describe("canDeleteTransaction", () => {
  it("lets owners and managers delete anything", () => {
    expect(canDeleteTransaction("owner", "someone", "me")).toBe(true);
    expect(canDeleteTransaction("manager", "someone", "me")).toBe(true);
  });

  it("lets contributors delete only their own", () => {
    expect(canDeleteTransaction("contributor", "me", "me")).toBe(true);
    expect(canDeleteTransaction("contributor", "someone", "me")).toBe(false);
    expect(canDeleteTransaction("contributor", "me", undefined)).toBe(false);
  });

  it("never lets viewers delete", () => {
    expect(canDeleteTransaction("viewer", "me", "me")).toBe(false);
  });

  it("leaves unknown roles to the server", () => {
    expect(canDeleteTransaction(undefined, "someone", "me")).toBe(true);
  });
});

describe("canWriteTransactions", () => {
  it("is false only for viewers", () => {
    expect(canWriteTransactions("viewer")).toBe(false);
    expect(canWriteTransactions("contributor")).toBe(true);
    expect(canWriteTransactions(undefined)).toBe(true);
  });
});

describe("canEditTransaction", () => {
  it("follows the same rule as deleting", () => {
    expect(canEditTransaction("owner", "someone", "me")).toBe(true);
    expect(canEditTransaction("manager", "someone", "me")).toBe(true);
    expect(canEditTransaction("contributor", "me", "me")).toBe(true);
    expect(canEditTransaction("contributor", "someone", "me")).toBe(false);
    expect(canEditTransaction("contributor", "me", undefined)).toBe(false);
    expect(canEditTransaction("viewer", "me", "me")).toBe(false);
    expect(canEditTransaction(undefined, "someone", "me")).toBe(true);
  });
});
