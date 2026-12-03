import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import viDashboard from "@/locales/vi/dashboard.json";

const assign = vi.fn();
let holdings: unknown = undefined;
let orphans: unknown = undefined;
vi.mock("@/modules/planner/hooks", () => ({
  useHoldingsQuery: () => ({ data: holdings }),
  useOrphansQuery: () => ({ data: orphans }),
  useAssignOrphanMutation: () => ({ mutate: assign, isPending: false }),
}));
vi.mock("@/components/state/toast-provider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

import { LeaveHoldingsWarning, OrphansSection } from "./orphans-section";

afterEach(cleanup);

const wrap = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="vi" messages={{ dashboard: viDashboard }} timeZone="UTC">
      {ui}
    </NextIntlClientProvider>,
  );

const member = (id: string, name: string) =>
  ({ userId: id, displayName: name, email: `${id}@x.test`, role: "member", status: "active" }) as never;

describe("LeaveHoldingsWarning", () => {
  it("says nothing when the member holds nothing", () => {
    holdings = { open_tasks: 0, dates: 0, items: 0, grace_days: 30 };
    wrap(<LeaveHoldingsWarning orgId="o" />);
    expect(screen.queryByTestId("leave-holdings")).toBeNull();
  });
  it("lists what becomes ownerless and the grace period", () => {
    holdings = { open_tasks: 2, dates: 1, items: 3, grace_days: 30 };
    wrap(<LeaveHoldingsWarning orgId="o" />);
    expect(screen.getByRole("alert")).toHaveTextContent("2 việc đang mở, 1 ngày quan trọng và 3 đồ đạc");
    expect(screen.getByRole("alert")).toHaveTextContent("30 ngày");
  });
});

describe("OrphansSection", () => {
  it("hands an ownerless task to the chosen member", () => {
    const now = 1_796_000_000;
    orphans = {
      graceDays: 30,
      orphans: [{ kind: "task", id: "t1", title: "Gọi thợ", orphaned_from: "gone", orphaned_at: now, expires_at: now + 5 * 86_400 }],
    };
    wrap(<OrphansSection orgId="o" members={[member("a", "An"), member("b", "Bình")]} now={now} />);
    expect(screen.getByText("Gọi thợ")).toBeInTheDocument();
    expect(screen.getByText("còn 5 ngày")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "b" } });
    fireEvent.click(screen.getByRole("button", { name: "Giao" }));
    expect(assign).toHaveBeenCalledWith({ kind: "task", id: "t1", userId: "b" }, expect.anything());
  });
  it("is hidden when nothing is ownerless", () => {
    orphans = { graceDays: 30, orphans: [] };
    wrap(<OrphansSection orgId="o" members={[]} />);
    expect(screen.queryByTestId("orphans-section")).toBeNull();
  });
});
