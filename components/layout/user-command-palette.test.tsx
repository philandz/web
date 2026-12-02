import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import enDashboard from "@/locales/en/dashboard.json";
import enTools from "@/locales/en/tools.json";

import { openCommandPalette, UserCommandPalette } from "./user-command-palette";

const push = vi.fn();
const mutate = vi.fn();
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/modules/planner/hooks", () => ({ useSaveTaskMutation: () => ({ mutate }) }));
vi.mock("@/modules/workspace/hooks", () => ({ useVisibleModules: () => new Set(["finance", "planner", "tools", "review"]) }));
vi.mock("@/lib/auth-store", () => ({ useAuthStore: (sel: (s: { selectedOrgId: string }) => unknown) => sel({ selectedOrgId: "o1" }) }));
vi.mock("@/components/state/toast-provider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

const wrap = () =>
  render(
    <NextIntlClientProvider locale="en" messages={{ tools: enTools, dashboard: enDashboard }} timeZone="UTC">
      <UserCommandPalette />
    </NextIntlClientProvider>,
  );

afterEach(cleanup);

describe("UserCommandPalette", () => {
  it("opens with Ctrl+K and jumps to a page", () => {
    wrap();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const box = screen.getByRole("combobox");
    fireEvent.change(box, { target: { value: "calen" } });
    // First item is "Add task", then the Calendar page.
    fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/calendar");
  });

  it("adds the typed text as a task and finds tools", () => {
    wrap();
    act(() => openCommandPalette());
    const box = screen.getByRole("combobox");
    fireEvent.change(box, { target: { value: "cidr" } });
    expect(screen.getByText("IPv4 CIDR")).toBeTruthy();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(mutate.mock.calls[0][0]).toEqual({ input: { title: "cidr" } });
  });
});
