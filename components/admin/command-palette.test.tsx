import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CommandPalette } from "@/components/admin/command-palette";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

const push = vi.fn();
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push }) }));

const search = vi.fn();
vi.mock("@/services/admin-support-service", () => ({
  adminSupportService: { search: (...a: unknown[]) => search(...a) },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CommandPalette", () => {
  it("opens with Ctrl+K and lists pages before typing", () => {
    render(<CommandPalette />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("items.users")).toBeInTheDocument();
    expect(search).not.toHaveBeenCalled();
  });

  it("searches after a pause and opens the chosen user with Enter", async () => {
    search.mockResolvedValue({
      users: [{ id: "u1", title: "Alice", subtitle: "alice@example.com" }],
      organizations: [],
      budgets: [],
    });
    render(<CommandPalette />);
    fireEvent.click(screen.getByText("trigger"));
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "alice" } });
    await waitFor(() => expect(screen.getByText("Alice")).toBeInTheDocument());
    expect(search).toHaveBeenCalledTimes(1);
    expect(search.mock.calls[0][0]).toBe("alice");
    // Pages that do not match are filtered out, so the user is first.
    await act(async () => {
      fireEvent.keyDown(input, { key: "Enter" });
    });
    expect(push).toHaveBeenCalledWith("/admin/users?user=u1");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not search for a single character", async () => {
    render(<CommandPalette />);
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "a" } });
    await new Promise((r) => setTimeout(r, 350));
    expect(search).not.toHaveBeenCalled();
  });
});
