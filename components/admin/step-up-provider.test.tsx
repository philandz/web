import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StepUpProvider, useStepUp } from "@/components/admin/step-up-provider";
import { clearStepUpToken, getStepUpToken, isStepUpCancelled } from "@/lib/admin/step-up";
import { ApiError } from "@/lib/http/errors";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));

const createStepUp = vi.fn();
vi.mock("@/services/admin-audit-service", () => ({
  adminAuditService: { createStepUp: (...a: unknown[]) => createStepUp(...a) },
}));

const required = () => new ApiError({ status: 428, code: "STEP_UP_REQUIRED", message: "Confirm" });

function Harness({ action, onDone }: { action: () => Promise<string>; onDone: (r: unknown) => void }) {
  const { run } = useStepUp();
  return (
    <button type="button" onClick={() => run(action).then(onDone, onDone)}>
      go
    </button>
  );
}

function setup(action: () => Promise<string>) {
  const onDone = vi.fn();
  render(
    <StepUpProvider>
      <Harness action={action} onDone={onDone} />
    </StepUpProvider>,
  );
  fireEvent.click(screen.getByText("go"));
  return onDone;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  clearStepUpToken();
});

describe("StepUpProvider", () => {
  it("asks for the password, stores the token and retries the action", async () => {
    createStepUp.mockResolvedValue({ token: "tok", expiresAt: Date.now() + 300_000 });
    const action = vi.fn().mockRejectedValueOnce(required()).mockResolvedValueOnce("done");
    const onDone = setup(action);

    const input = await screen.findByLabelText("password");
    fireEvent.change(input, { target: { value: "secret" } });
    fireEvent.click(screen.getByText("confirm"));

    await waitFor(() => expect(onDone).toHaveBeenCalledWith("done"));
    expect(createStepUp).toHaveBeenCalledWith("secret");
    expect(getStepUpToken()).toBe("tok");
    expect(action).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the dialog open with a message on a wrong password", async () => {
    createStepUp.mockRejectedValue(new ApiError({ status: 403, code: "permission_denied", message: "Incorrect" }));
    const action = vi.fn().mockRejectedValue(required());
    const onDone = setup(action);

    fireEvent.change(await screen.findByLabelText("password"), { target: { value: "bad" } });
    fireEvent.click(screen.getByText("confirm"));

    expect(await screen.findByRole("alert")).toHaveTextContent("wrongPassword");
    expect(onDone).not.toHaveBeenCalled();
    expect(getStepUpToken()).toBeNull();
  });

  it("rejects with a cancel error when the admin closes the dialog", async () => {
    const action = vi.fn().mockRejectedValue(required());
    const onDone = setup(action);

    await screen.findByLabelText("password");
    fireEvent.click(screen.getByText("cancel"));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(isStepUpCancelled(onDone.mock.calls[0][0])).toBe(true);
    expect(action).toHaveBeenCalledTimes(1);
  });
});
