import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import enCommon from "@/locales/en/common.json";
import enPlanner from "@/locales/en/planner.json";

import { ItemDialog } from "./item-dialog";

const mutate = vi.fn();
vi.mock("@/modules/planner/hooks", () => ({ useSaveItemMutation: () => ({ mutate, isPending: false }) }));
vi.mock("@/components/state/toast-provider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

afterEach(cleanup);

describe("ItemDialog", () => {
  it("saves an item with its warranty and a maintenance rule", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{ planner: enPlanner, common: enCommon }} timeZone="UTC">
        <ItemDialog open orgId="o1" onClose={vi.fn()} />
      </NextIntlClientProvider>,
    );
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Máy lạnh" } });
    fireEvent.change(screen.getByLabelText("Regular maintenance"), { target: { value: "FREQ=MONTHLY;INTERVAL=6" } });
    expect(screen.getByText("First time")).toBeTruthy();
    fireEvent.click(screen.getByText("Save"));
    expect(mutate.mock.calls[0][0]).toMatchObject({
      id: undefined,
      input: { name: "Máy lạnh", category: "appliance", currency: "VND", maintenance_repeat: "FREQ=MONTHLY;INTERVAL=6" },
    });
  });
});
