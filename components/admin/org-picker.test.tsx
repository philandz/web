import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { OrgPicker } from "./org-picker";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

const orgs = [
  { id: "o1", name: "Alpha Org", ownerId: "u1", status: "active", createdAt: 1 },
  { id: "o2", name: "Beta Org", ownerId: "u2", status: "active", createdAt: 2 },
];

vi.mock("@/modules/admin/hooks", () => ({
  useAdminOrgsQuery: () => ({ data: { items: orgs }, isLoading: false }),
  useAdminOrgQuery: (id?: string) => ({ data: orgs.find((o) => o.id === id) }),
}));

describe("OrgPicker", () => {
  it("keeps the list closed until it is opened, then reports the chosen organization", () => {
    const onChange = vi.fn();
    render(<OrgPicker value="" onChange={onChange} />);

    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /all/ }));
    fireEvent.click(screen.getByRole("option", { name: /Beta Org/ }));

    expect(onChange).toHaveBeenCalledWith("o2");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("shows the selected organization and can clear it", () => {
    const onChange = vi.fn();
    render(<OrgPicker value="o1" onChange={onChange} />);

    expect(screen.getByText("Alpha Org")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("clear"));
    expect(onChange).toHaveBeenCalledWith("");
  });
});
