import { beforeEach, describe, expect, it } from "vitest";

import { useAuthStore } from "./auth-store";

const org = (id: string) => ({ id, name: id, role: "owner" }) as never;

describe("auth store sign-in", () => {
  beforeEach(() => useAuthStore.getState().clearAuth());

  it("always starts a new session without a selected organization (ADR-0005)", () => {
    const s = useAuthStore.getState();
    s.setSession({ token: "t1", userType: "normal", organizations: [org("a"), org("b")] });
    useAuthStore.getState().selectOrganization("a");
    expect(useAuthStore.getState().selectedOrgId).toBe("a");

    // signing in again, even with the same organizations, asks for the organization again
    useAuthStore.getState().setSession({ token: "t2", userType: "normal", organizations: [org("a"), org("b")] });
    expect(useAuthStore.getState().selectedOrgId).toBeNull();
  });
});
