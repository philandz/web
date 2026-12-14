import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SharingDetailSheet } from "@/components/admin/sharing-detail-sheet";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));

const listParticipants = vi.fn();
const listActivity = vi.fn();
vi.mock("@/services/sharing-service", () => ({
  sharingService: {
    listParticipants: (...a: unknown[]) => listParticipants(...a),
    listActivity: (...a: unknown[]) => listActivity(...a),
  },
}));

function renderSheet(budget: { id: string; name: string } | null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SharingDetailSheet budget={budget} onClose={() => {}} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SharingDetailSheet", () => {
  it("renders nothing and fetches nothing while no budget is selected", () => {
    renderSheet(null);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(listParticipants).not.toHaveBeenCalled();
    expect(listActivity).not.toHaveBeenCalled();
  });

  it("lists members and activity, and narrows the activity by action", async () => {
    listParticipants.mockResolvedValue([
      { participantId: "p1", budgetId: "b1", kind: "MEMBER", displayName: "Ann", joinedAt: 1_700_000_000, lastSeenAt: 0, revoked: false },
      { participantId: "p2", budgetId: "b1", kind: "GUEST", displayName: "Bob", joinedAt: 0, lastSeenAt: 0, revoked: true },
    ]);
    listActivity.mockResolvedValue([
      { id: "a1", budgetId: "b1", actorParticipantId: "p1", actorDisplayName: "Ann", action: "EXPENSE_CREATED", targetType: "", targetId: "", metadataJson: '{"note":"Dinner"}', createdAt: 1_700_000_000 },
    ]);

    renderSheet({ id: "b1", name: "Trip" });

    expect(await screen.findByText("Ann", { selector: "span.font-medium" })).toBeTruthy();
    expect(screen.getByText("Bob")).toBeTruthy();
    expect(screen.getByText("revoked")).toBeTruthy();
    expect(await screen.findByText("Dinner")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("filter.actionType"), { target: { value: "SETTLEMENT" } });
    await waitFor(() =>
      expect(listActivity).toHaveBeenLastCalledWith(expect.objectContaining({ budgetId: "b1", action: "SETTLEMENT" })),
    );
  });
});
