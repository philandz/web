import { afterEach, describe, expect, it } from "vitest";

import { flagsScript, isFeatureEnabled, parseFlag, readEnvFlags } from "./features";

afterEach(() => {
  delete window.__PHILANDZ_FLAGS__;
});

describe("feature flags", () => {
  it("parses truthy values only", () => {
    expect(parseFlag("1")).toBe(true);
    expect(parseFlag("true")).toBe(true);
    expect(parseFlag("TRUE")).toBe(true);
    expect(parseFlag("0")).toBe(false);
    expect(parseFlag("")).toBe(false);
    expect(parseFlag(undefined)).toBe(false);
  });

  it("defaults to off when nothing is set", () => {
    expect(readEnvFlags({}).transfers).toBe(false);
  });

  it("reads FEATURE_* and the older NEXT_PUBLIC_FEATURE_* at run time", () => {
    const f = readEnvFlags({ FEATURE_UI_REFRESH: "1", NEXT_PUBLIC_FEATURE_DEBT_V2: "true", FEATURE_TRANSFERS: "0" });
    expect(f.uiRefresh).toBe(true);
    expect(f.debtV2).toBe(true);
    expect(f.transfers).toBe(false);
    expect(f.focusCity).toBe(false);
  });

  it("prefers FEATURE_* over the build-time name", () => {
    expect(readEnvFlags({ FEATURE_UI_REFRESH: "0", NEXT_PUBLIC_FEATURE_UI_REFRESH: "1" }).uiRefresh).toBe(false);
  });

  it("uses what the server wrote into the page", () => {
    const f = readEnvFlags({ FEATURE_NOTIFICATIONS: "1" });
    new Function(flagsScript(f))();
    expect(isFeatureEnabled("notifications")).toBe(true);
    expect(isFeatureEnabled("uiRefresh")).toBe(false);
  });
});
