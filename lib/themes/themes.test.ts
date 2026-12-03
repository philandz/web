import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { buildThemeCss, contrast, hexToHslTriplet, neutralOf, STATUS } from "./css";
import { LEGACY_SKIN, skinOf } from "./registry";
import { SKINS } from "./tokens";

const CSS_PATH = join(__dirname, "../../styles/themes.css");

describe("styles/themes.css", () => {
  it("is generated from the tokens (run `npm run gen:themes` after editing tokens.ts)", () => {
    const css = buildThemeCss();
    if (process.env.GEN_THEMES) writeFileSync(CSS_PATH, css);
    expect(readFileSync(CSS_PATH, "utf8")).toBe(css);
  });
  it("converts hex to the HSL triplet the variables use", () => {
    expect(hexToHslTriplet("#FFFFFF")).toBe("0 0% 100%");
    expect(hexToHslTriplet("#9C1B5B")).toBe("330.2 70.5% 35.9%");
  });
});

describe("theme contrast (WCAG, ADR-0006 §8)", () => {
  for (const t of SKINS) {
    const text = t.id === "high-contrast" ? 7 : 4.5;
    for (const [mode, p] of [["light", t.light], ["dark", t.dark]] as const) {
      if (!p) continue;
      const status = mode === "dark" || !t.light ? STATUS.dark : STATUS.light;
      it(`${t.id} ${mode}`, () => {
        const pairs: [string, string, string, number][] = [
          ["ink on page", p.ink, p.bg, text],
          ["ink on card", p.ink, p.surf, text],
          ["muted on card", p.muted, p.surf, 4.5],
          ["muted on page", p.muted, p.bg, 4.5],
          ["button text", p.priInk, p.pri, 4.5],
          ["primary as text", p.pri, p.surf, 4.5],
          ["ink on tint", p.ink, p.wash, 4.5],
          ["muted on neutral", p.muted, neutralOf(p), 4.5],
          ["mark on card", p.acc, p.surf, 3],
          ["good on card", status.good, p.surf, 4.5],
          ["warn on card", status.warn, p.surf, 4.5],
          ["bad on card", status.bad, p.surf, 4.5],
        ];
        const failing = pairs.filter(([, a, b, min]) => contrast(a, b) < min).map(([name, a, b]) => `${name} ${contrast(a, b).toFixed(2)}`);
        expect(failing).toEqual([]);
      });
    }
  }
});

describe("registry", () => {
  it("maps every ADR-0005 id to a skin", () => {
    for (const [old, skin] of Object.entries(LEGACY_SKIN)) expect(skinOf(old)).toBe(skin);
    expect(skinOf("nope")).toBe("almanac");
    expect(SKINS).toHaveLength(13);
  });
});
