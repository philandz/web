import { describe, expect, it } from "vitest";

import { timezoneOptions } from "./timezones";

describe("timezoneOptions", () => {
  it("keeps the list order and adds the current and device zones once", () => {
    const out = timezoneOptions("Europe/Paris", "Asia/Ho_Chi_Minh");
    expect(out[0]).toBe("Asia/Ho_Chi_Minh");
    expect(out.filter((z) => z === "Asia/Ho_Chi_Minh")).toHaveLength(1);
    expect(out.at(-1)).toBe("Europe/Paris");
    expect(timezoneOptions("", null)).not.toContain("");
  });
});
