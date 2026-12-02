import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import enCommon from "@/locales/en/common.json";
import enPlanner from "@/locales/en/planner.json";

import { DateFormDialog } from "./date-form-dialog";

const mutate = vi.fn();
vi.mock("@/modules/planner/hooks", () => ({
  useSaveDateMutation: () => ({ mutate, isPending: false }),
  useContactsQuery: () => ({ data: [{ id: "c1", name: "Bà nội", relation: "Bà" }] }),
  useCreateContactMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/components/notes/related-notes", () => ({ RelatedNotes: () => null }));
vi.mock("@/components/state/toast-provider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

function ui() {
  return render(
    <NextIntlClientProvider locale="en" messages={{ planner: enPlanner, common: enCommon }} timeZone="UTC">
      <DateFormDialog open orgId="o1" onClose={vi.fn()} />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => mutate.mockReset());
afterEach(cleanup);

describe("DateFormDialog", () => {
  it("saves a yearly lunar death anniversary without a year", () => {
    ui();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Giỗ ông" } });
    fireEvent.change(screen.getByLabelText("Type"), { target: { value: "death_anniversary" } });
    fireEvent.change(screen.getByLabelText("Lunar day"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Lunar month"), { target: { value: "3" } });
    expect(screen.getByText(/^Next: /)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Person"), { target: { value: "c1" } });
    fireEvent.click(screen.getByText("Save"));
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate.mock.calls[0][0].input).toMatchObject({
      title: "Giỗ ông",
      kind: "death_anniversary",
      calendar: "lunar",
      lunar: { year: 0, month: 3, day: 10, is_leap: false },
      repeat: "yearly",
      contact_id: "c1",
      remind_days_before: [7, 0],
    });
  });

  it("shows the problem instead of saving", () => {
    ui();
    fireEvent.click(screen.getByText("Save"));
    expect(screen.getByText("Enter a name.")).toBeTruthy();
    expect(mutate).not.toHaveBeenCalled();
  });
});
