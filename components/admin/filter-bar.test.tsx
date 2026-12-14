import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FilterBar, SearchInput } from "@/components/admin/filter-bar";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("SearchInput", () => {
  it("reports one trimmed value after typing stops", () => {
    const onChange = vi.fn();
    render(<SearchInput value="" onChange={onChange} placeholder="Search users" />);
    const box = screen.getByLabelText("Search users");
    fireEvent.change(box, { target: { value: "a" } });
    fireEvent.change(box, { target: { value: "ann " } });
    expect(onChange).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(300); });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("ann");
  });

  it("follows an outside reset and clears immediately", () => {
    const onChange = vi.fn();
    const { rerender } = render(<SearchInput value="ann" onChange={onChange} placeholder="Search" />);
    expect(screen.getByLabelText("Search")).toHaveValue("ann");
    fireEvent.click(screen.getByRole("button", { name: "clearFilters" }));
    expect(onChange).toHaveBeenCalledWith("");
    rerender(<SearchInput value="zed" onChange={onChange} placeholder="Search" />);
    expect(screen.getByLabelText("Search")).toHaveValue("zed");
  });
});

describe("FilterBar", () => {
  it("offers a reset only when a filter is active", () => {
    const onClear = vi.fn();
    const { rerender } = render(<FilterBar hasFilters={false} onClear={onClear}><span>x</span></FilterBar>);
    expect(screen.queryByRole("button", { name: "clearFilters" })).toBeNull();
    rerender(<FilterBar hasFilters onClear={onClear}><span>x</span></FilterBar>);
    fireEvent.click(screen.getByRole("button", { name: "clearFilters" }));
    expect(onClear).toHaveBeenCalled();
  });
});
