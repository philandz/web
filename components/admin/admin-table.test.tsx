import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminTable, type AdminColumn } from "@/components/admin/admin-table";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${JSON.stringify(values)}` : key,
}));

afterEach(cleanup);

interface Row {
  id: string;
  name: string;
  email: string;
}

const rows: Row[] = [
  { id: "1", name: "An", email: "an@x.io" },
  { id: "2", name: "Bình", email: "binh@x.io" },
];

const columns: AdminColumn<Row>[] = [
  { key: "name", header: "Name", sortKey: "name", cell: (r) => r.name },
  { key: "email", header: "Email", cell: (r) => r.email },
];

function table(props: Partial<React.ComponentProps<typeof AdminTable<Row>>> = {}) {
  return render(<AdminTable columns={columns} rows={rows} rowKey={(r) => r.id} {...props} />);
}

describe("AdminTable", () => {
  it("renders a header per column and a row per item", () => {
    table();
    const desktop = screen.getByRole("table");
    expect(within(desktop).getAllByRole("columnheader")).toHaveLength(2);
    expect(within(desktop).getAllByRole("row")).toHaveLength(3);
  });

  it("sorts through the header button and reports aria-sort", () => {
    const onSort = vi.fn();
    table({ onSort, sort: { key: "name", dir: "desc" } });
    const header = screen.getByRole("columnheader", { name: /Name/ });
    expect(header).toHaveAttribute("aria-sort", "descending");
    fireEvent.click(within(header).getByRole("button"));
    expect(onSort).toHaveBeenCalledWith("name");
    expect(screen.getByRole("columnheader", { name: "Email" })).not.toHaveAttribute("aria-sort");
  });

  it("opens a row on click and on Enter, but not from the actions cell", () => {
    const onRowClick = vi.fn();
    const onAction = vi.fn();
    table({
      onRowClick,
      rowActions: (r) => <button onClick={() => onAction(r.id)}>act-{r.id}</button>,
    });
    const desktop = screen.getByRole("table");
    const firstRow = within(desktop).getAllByRole("row")[1];
    fireEvent.click(firstRow);
    expect(onRowClick).toHaveBeenLastCalledWith(rows[0]);
    fireEvent.keyDown(firstRow, { key: "Enter" });
    expect(onRowClick).toHaveBeenCalledTimes(2);

    fireEvent.click(within(desktop).getByText("act-2"));
    expect(onAction).toHaveBeenCalledWith("2");
    expect(onRowClick).toHaveBeenCalledTimes(2);
  });

  it("shows the empty message, a skeleton while loading and a retry on error", () => {
    const { rerender } = table({ rows: [], emptyMessage: "Nobody here" });
    expect(screen.getAllByText("Nobody here").length).toBeGreaterThan(0);

    rerender(<AdminTable columns={columns} rows={[]} rowKey={(r) => r.id} loading />);
    expect(screen.getByRole("status")).toBeInTheDocument();

    const onRetry = vi.fn();
    rerender(<AdminTable columns={columns} rows={[]} rowKey={(r) => r.id} error onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "retry" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("keeps showing old rows while a refetch is in flight", () => {
    table({ loading: true });
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getAllByText("An").length).toBeGreaterThan(0);
  });

  it("pages through the pagination bar", () => {
    const onPage = vi.fn();
    table({
      meta: { page: 2, pageSize: 20, totalPages: 3, totalRows: 45 },
      onPage,
      onPageSize: vi.fn(),
    });
    fireEvent.click(screen.getByRole("button", { name: "nextPage" }));
    expect(onPage).toHaveBeenCalledWith(3);
  });
});
