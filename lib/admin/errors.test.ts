import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/http/errors";
import { adminErrorMessage } from "./errors";

const make = (status: number, message: string) => new ApiError({ code: "x", status, message });

describe("adminErrorMessage", () => {
  it("shows a server rule written for the admin", () => {
    expect(adminErrorMessage(make(400, "User owns 1 organization(s)"), "fallback")).toBe("User owns 1 organization(s)");
    expect(adminErrorMessage(make(409, "Conflict"), "fallback")).toBe("Conflict");
  });

  it("hides internal failures", () => {
    expect(adminErrorMessage(make(500, "error returned from database"), "fallback")).toBe("fallback");
  });

  it("falls back for unknown errors", () => {
    expect(adminErrorMessage(new Error("boom"), "fallback")).toBe("fallback");
    expect(adminErrorMessage(null, "fallback")).toBe("fallback");
  });
});
