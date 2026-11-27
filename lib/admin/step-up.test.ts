import { afterEach, describe, expect, it, vi } from "vitest";

import {
  clearStepUpToken,
  getStepUpToken,
  isStepUpCancelled,
  isStepUpRequired,
  runWithStepUp,
  setStepUpToken,
} from "@/lib/admin/step-up";
import { ApiError } from "@/lib/http/errors";

const stepUpError = () => new ApiError({ status: 428, code: "STEP_UP_REQUIRED", message: "Confirm" });

describe("step-up token store", () => {
  afterEach(() => clearStepUpToken());

  it("returns the token until shortly before expiry", () => {
    setStepUpToken("t", 100_000);
    expect(getStepUpToken(50_000)).toBe("t");
    // Inside the 15 s safety margin the token is dropped.
    expect(getStepUpToken(90_000)).toBeNull();
    expect(getStepUpToken(50_000)).toBeNull();
  });

  it("recognises the gateway's step-up refusal", () => {
    expect(isStepUpRequired(stepUpError())).toBe(true);
    expect(isStepUpRequired(new ApiError({ status: 403, code: "FORBIDDEN", message: "x" }))).toBe(false);
    expect(isStepUpRequired(new Error("x"))).toBe(false);
  });
});

describe("runWithStepUp", () => {
  it("passes results straight through when no step-up is needed", async () => {
    const ask = vi.fn();
    await expect(runWithStepUp(async () => 42, ask)).resolves.toBe(42);
    expect(ask).not.toHaveBeenCalled();
  });

  it("asks once and retries after a step-up refusal", async () => {
    const action = vi.fn().mockRejectedValueOnce(stepUpError()).mockResolvedValueOnce("ok");
    const ask = vi.fn().mockResolvedValue(true);
    await expect(runWithStepUp(action, ask)).resolves.toBe("ok");
    expect(ask).toHaveBeenCalledTimes(1);
    expect(action).toHaveBeenCalledTimes(2);
  });

  it("raises a cancel error when the admin closes the dialog", async () => {
    const action = vi.fn().mockRejectedValue(stepUpError());
    const err = await runWithStepUp(action, async () => false).catch((e: unknown) => e);
    expect(isStepUpCancelled(err)).toBe(true);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("does not ask for other errors", async () => {
    const ask = vi.fn();
    const failure = new ApiError({ status: 412, code: "failed_precondition", message: "owns org" });
    await expect(runWithStepUp(() => Promise.reject(failure), ask)).rejects.toBe(failure);
    expect(ask).not.toHaveBeenCalled();
  });
});
