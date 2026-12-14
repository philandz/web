import { describe, expect, it } from "vitest";

import { applyUrlPatch, buildUrlQuery, readUrlState, toPositiveInt } from "./url-state";

const spec = { q: "", status: "", page: "1", pageSize: "20" };

describe("readUrlState", () => {
  it("falls back to defaults for missing and empty values", () => {
    const get = (k: string) => ({ q: "ann", status: "" } as Record<string, string>)[k] ?? null;
    expect(readUrlState(spec, get)).toEqual({ q: "ann", status: "", page: "1", pageSize: "20" });
  });
});

describe("buildUrlQuery", () => {
  it("leaves out defaults and empty values", () => {
    expect(buildUrlQuery(spec, { q: "", status: "", page: "1", pageSize: "20" })).toBe("");
    expect(buildUrlQuery(spec, { q: "a b", status: "active", page: "3", pageSize: "20" })).toBe(
      "q=a+b&status=active&page=3",
    );
  });
});

describe("applyUrlPatch", () => {
  const current = { q: "x", status: "", page: "4", pageSize: "20" };

  it("resets the page when a filter changes", () => {
    expect(applyUrlPatch(spec, current, { status: "active" }).page).toBe("1");
    expect(applyUrlPatch(spec, current, { pageSize: "50" }).page).toBe("1");
  });

  it("keeps an explicit page change", () => {
    expect(applyUrlPatch(spec, current, { page: "5" }).page).toBe("5");
  });

  it("does not mutate the current values", () => {
    applyUrlPatch(spec, current, { q: "y" });
    expect(current.page).toBe("4");
  });
});

describe("toPositiveInt", () => {
  it("parses positives and rejects the rest", () => {
    expect(toPositiveInt("7", 1)).toBe(7);
    expect(toPositiveInt("0", 1)).toBe(1);
    expect(toPositiveInt("-2", 1)).toBe(1);
    expect(toPositiveInt("abc", 20)).toBe(20);
  });

  it("keeps the page for keys that only open a panel", () => {
    const spec = { q: "", page: "1", user: "" } as const;
    const next = applyUrlPatch(spec, { q: "", page: "3", user: "" }, { user: "u1" }, "page", ["user"]);
    expect(next.page).toBe("3");
    const filtered = applyUrlPatch(spec, { q: "", page: "3", user: "" }, { q: "x" }, "page", ["user"]);
    expect(filtered.page).toBe("1");
  });
});
