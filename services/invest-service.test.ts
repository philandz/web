import { beforeEach, describe, expect, it, vi } from "vitest";

const patch = vi.fn();
vi.mock("@/lib/http/client", () => ({ apiClient: { patch: (...a: unknown[]) => patch(...a) } }));

import { investService } from "./invest-service";

const raw = {
  id: "a1", budget_id: "b1", asset_type: "savings_deposit", name: "Sổ ACB", status: "active",
  principal: 12_000_000, annual_rate: 0.05, interest_type: "simple", start_date: "2026-01-01",
  current_value: 12_000_000, cost_basis: 12_000_000, unrealized_pnl: 0, pnl_pct: 0,
};

describe("investService.updateAsset", () => {
  beforeEach(() => patch.mockReset());

  // QA 2026-12-04: the gateway answers with the asset itself; reading `.asset` threw and the
  // dialog said "Failed to update asset" although the change was saved.
  it("reads the asset the gateway returns, with or without an envelope", async () => {
    patch.mockResolvedValueOnce(raw);
    expect((await investService.updateAsset("b1", "a1", { name: "Sổ ACB" })).principal).toBe(12_000_000);
    patch.mockResolvedValueOnce({ asset: raw });
    expect((await investService.updateAsset("b1", "a1", { name: "Sổ ACB" })).name).toBe("Sổ ACB");
  });

  // QA 2026-12-04: principal 10M → 12M was never sent, so the old amount stayed.
  it("sends every field the edit form changes", async () => {
    patch.mockResolvedValueOnce(raw);
    await investService.updateAsset("b1", "a1", {
      name: "Sổ ACB", principal: 12_000_000, interestType: "compound", startDate: "2026-02-01",
      ticker: "VNM", exchange: "HNX", purchaseDate: "2026-02-02",
    });
    expect(patch.mock.calls[0][1]).toMatchObject({
      name: "Sổ ACB", principal: 12_000_000, interest_type: "compound", start_date: "2026-02-01",
      ticker: "VNM", exchange: "HNX", purchase_date: "2026-02-02",
    });
  });
});
