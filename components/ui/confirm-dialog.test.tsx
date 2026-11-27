import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

afterEach(cleanup);

function dialog(props: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}) {
  const onConfirm = vi.fn();
  render(
    <ConfirmDialog
      open
      onOpenChange={() => {}}
      title="Delete user"
      confirmLabel="Delete"
      onConfirm={onConfirm}
      {...props}
    />,
  );
  return onConfirm;
}

describe("ConfirmDialog", () => {
  it("confirms straight away without a required text", () => {
    const onConfirm = dialog();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("holds the confirm button until the exact text is typed", () => {
    const onConfirm = dialog({ requireText: "an@x.io", requireTextLabel: "Type the email" });
    const confirm = screen.getByRole("button", { name: "Delete" });
    expect(confirm).toBeDisabled();
    const box = screen.getByLabelText("Type the email");
    fireEvent.change(box, { target: { value: "an@x" } });
    expect(confirm).toBeDisabled();
    fireEvent.change(box, { target: { value: " an@x.io " } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("shows the busy label and blocks both buttons while loading", () => {
    dialog({ loading: true, loadingLabel: "Deleting…" });
    expect(screen.getByRole("button", { name: "Deleting…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });
});
