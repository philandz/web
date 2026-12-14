import { describe, expect, it } from "vitest";

import { applyAppearanceAttributes, DEFAULT_PREFERENCES, parsePreferences, resolveAppearance, toWire } from "./appearance";

describe("resolveAppearance", () => {
  it("lets the default theme follow the chosen mode", () => {
    expect(resolveAppearance({ ...DEFAULT_PREFERENCES, colorMode: "dark" })).toEqual({ mode: "dark", palette: null, fontScale: "md" });
    expect(resolveAppearance(DEFAULT_PREFERENCES).mode).toBe("system");
  });
  it("fixes light/dark for the youthful themes", () => {
    expect(resolveAppearance({ ...DEFAULT_PREFERENCES, theme: "neon-lime", colorMode: "light" })).toMatchObject({ mode: "dark", palette: "neon-lime" });
    expect(resolveAppearance({ ...DEFAULT_PREFERENCES, theme: "ocean", colorMode: "dark" })).toMatchObject({ mode: "light", palette: "ocean" });
  });
  it("treats a saved 'dark' theme as the default theme in dark mode", () => {
    expect(resolveAppearance({ ...DEFAULT_PREFERENCES, theme: "dark" })).toMatchObject({ mode: "dark", palette: null });
  });
});

describe("parsePreferences", () => {
  it("reads the API shape and drops unknown values", () => {
    const p = parsePreferences({ theme: "sunset", color_mode: "weird", module_colors: false, font_scale: "lg", hidden_modules: ["tools", "finance", "x"] });
    expect(p).toEqual({ theme: "sunset", colorMode: "system", moduleColors: false, fontScale: "lg", hiddenModules: ["tools"] });
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
  });
  it("round-trips through the wire format", () => {
    const p = { ...DEFAULT_PREFERENCES, theme: "ocean" as const, hiddenModules: ["review" as const] };
    expect(parsePreferences(toWire(p))).toEqual(p);
  });
});

describe("applyAppearanceAttributes", () => {
  it("sets and clears the html attributes", () => {
    const el = document.createElement("html");
    applyAppearanceAttributes({ mode: "dark", palette: "neon-lime", fontScale: "lg" }, false, el);
    expect(el.getAttribute("data-theme")).toBe("neon-lime");
    expect(el.getAttribute("data-font-scale")).toBe("lg");
    expect(el.getAttribute("data-module-colors")).toBe("off");
    applyAppearanceAttributes({ mode: "system", palette: null, fontScale: "md" }, true, el);
    expect(el.hasAttribute("data-theme")).toBe(false);
    expect(el.hasAttribute("data-font-scale")).toBe(false);
  });
});

describe("resolveAppearance with the UI refresh (ADR-0006)", () => {
  it("maps old ids to the nearest skin and keeps the chosen mode", () => {
    expect(resolveAppearance(DEFAULT_PREFERENCES, true)).toEqual({ mode: "system", palette: null, skin: "almanac", fontScale: "md" });
    expect(resolveAppearance({ ...DEFAULT_PREFERENCES, theme: "dark" }, true)).toMatchObject({ mode: "dark", skin: "almanac" });
    expect(resolveAppearance({ ...DEFAULT_PREFERENCES, theme: "cotton-candy", colorMode: "dark" }, true)).toMatchObject({ mode: "dark", skin: "candy" });
    expect(resolveAppearance({ ...DEFAULT_PREFERENCES, theme: "ocean" }, true)).toMatchObject({ skin: "celadon" });
  });
  it("keeps Deep night dark whatever the mode", () => {
    expect(resolveAppearance({ ...DEFAULT_PREFERENCES, theme: "deep-night", colorMode: "light" }, true)).toMatchObject({ mode: "dark", skin: "deep-night" });
    expect(resolveAppearance({ ...DEFAULT_PREFERENCES, theme: "sunset" }, true)).toMatchObject({ mode: "dark", skin: "deep-night" });
  });
  it("falls back to the default palette when the flag is off and a new id is saved", () => {
    expect(resolveAppearance({ ...DEFAULT_PREFERENCES, theme: "zen", colorMode: "light" }, false)).toEqual({ mode: "light", palette: null, fontScale: "md" });
  });
  it("accepts the new ids from the API and writes data-skin", () => {
    expect(parsePreferences({ theme: "high-contrast" }).theme).toBe("high-contrast");
    const el = document.createElement("html");
    applyAppearanceAttributes({ mode: "dark", palette: null, skin: "tet", fontScale: "md" }, true, el);
    expect(el.getAttribute("data-skin")).toBe("tet");
    expect(el.hasAttribute("data-theme")).toBe(false);
    applyAppearanceAttributes({ mode: "system", palette: null, fontScale: "md" }, true, el);
    expect(el.hasAttribute("data-skin")).toBe(false);
  });
});
